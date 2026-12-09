import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../firebase/firebaseConfig";

// local storage configureation

const STORAGE_KEY = "@cafegraphic_entries";
const PHOTO_DIRECTORY = new Directory(Paths.document, "cafegraphic-treats");
const CATEGORIES = ["Coffee ☕︎", "Tea 𑣿", "Bakery 𔓐", "Blended 𖠚", "Other ✩"];
export default function HomeScreen() {
  // journal entries
  const [entries, setEntries] = useState([]);

  // MODAL AND FORM STATES
  const [modalVisible, setModalVisible] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [editingEntry, setEditingEntry] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  // Application status
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // location states
  const [location, setLocation] = useState(null);
  const [gettingLocation, setGettingLocation] = useState(false);

  // load saved entries when the app opens
  useEffect(() => {
    loadTreats();
  }, []);

  async function loadTreats() {
    try {
      const savedTreats = await AsyncStorage.getItem(STORAGE_KEY);
      if (savedTreats != null) {
        setEntries(JSON.parse(savedTreats));
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Unable to load Treats");
    } finally {
      setLoading(false);
    }
  }

  async function takePhoto() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow camera access to take photos",
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditting: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        setPhoto(result.assets[0]);
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Camera error", "Unable to take a photo");
    }
  }

  async function choosePhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditting: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        setPhoto(result.assets[0]);
      }
    } catch (error) {
      console.error(error);
      Alert.alert(
        "Photo Library Error",
        "unable to select a photo from library",
      );
    }
  }

  // implement getCurrentLocation
  async function getCurrentLocation() {
    try {
      setGettingLocation(true);

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Location Permission",
          "Location permission was denied. You can still save your journal entry with GPS coordinates.",
        );

        return null;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });

      const coordinates = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      };
      return coordinates;
    } catch (error) {
      console.error(error, "Location error");

      Alert.alert("Location Error", "Unable to retrieve your GPS location.");

      return null;
    } finally {
      setGettingLocation(false);
    }
  }

  function getImageExtension(asset) {
    const mimeType = asset.mimeType?.toLowerCase();
    if (mimeType === "image/png") return "png";
    if (mimeType === "image/webp") return "webp";
    if (mimeType === "image/heic") return "heic";
    if (mimeType === "image/heif") return "heif";
    if (mimeType === "image/jpeg") return "jpeg";
    const extension = asset.fileName?.split(".").pop()?.toLowerCase();

    const allowed = ["png", "webp", "heic", "heif", "jpeg", "jpg"];
    return allowed.includes(extension) ? extension : "jpg";
  }

  function savePhoto(asset) {
    if (!PHOTO_DIRECTORY.exists) {
      PHOTO_DIRECTORY.create({
        intermediates: true,
        idempotent: true,
      });
    }

    // implement getCurrentLocation
    async function getCurrentLocation() {
      try {
        setGettingLocation(true);
        const { status } = await Location.requestForegroundPermissionAsync();
        if (status !== "granted") {
          Alert.alert(
            "Location Permission",
            "Location permission was denied. You can still save your journal entry with GPS coordinates.",
          );
          return null;
        }
        const currentLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Highest,
          // sets the level of accuracy of gps location
        });

        const coordinates = {
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        };
        return coordinates;
      } catch (error) {
        console.error(error, "Location error");

        Alert.alert("Location Error", "Unable to retrieve your GPS location.");

        return null;
      } finally {
        setGettingLocation(false);
      }
    }

    const extension = getImageExtension(asset);
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    const source = new File(asset.uri);
    const destination = new File(PHOTO_DIRECTORY, fileName);
    source.copy(destination);
    return destination.uri;
  }

  // SAVE TREAT FUNCTION

  async function saveTreat() {
    if (saving) return;
    if (!photo || !title.trim() || !category) {
      Alert.alert(
        "Missing information",
        "Please select a treat, enter a title, and choose a category.",
      );
      return;
    }
    setSaving(true);
    let savePhotoUri = null;

    try {
      const coordinates = await getCurrentLocation();
      savePhotoUri = savePhoto(photo);
      const newEntry = {
        id: `$${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title: title.trim(),
        description: description.trim(),
        category,
        image: savePhotoUri,
        date: new Date().toISOString(),
        latitude: coordinates?.latitude ?? null,
        longitude: coordinates?.longitude ?? null,
      };
      const updatedEntries = [newEntry, ...entries];

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedEntries));
      setEntries(updatedEntries);
      closeModal();
    } catch (error) {
      console.error(error);
      Alert.alert("Save Error", "Unable to save this treat.");
      if (savePhotoUri) {
        try {
          const file = new File(savePhotoUri);
          if (file.exists) {
            file.delete();
          }
        } catch (cleanupError) {
          console.error("Unable to remove the unsaved photo:", cleanupError);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateTreat() {
    if (saving || !editingEntry) return;
    if (!title.trim() || !category) {
      Alert.alert(
        "Missing information",
        "Please enter a title and choose a category.",
      );
      return;
    }

    setSaving(true);
    let updatedPhotoUri = null;

    try {
      if (photo) {
        updatedPhotoUri = savePhoto(photo);
      }

      const updatedEntry = {
        ...editingEntry,
        title: title.trim(),
        description: description.trim(),
        category,
        image: updatedPhotoUri ?? editingEntry.image,
      };
      const updatedEntries = entries.map((item) =>
        item.id === editingEntry.id ? updatedEntry : item,
      );

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedEntries));
      setEntries(updatedEntries);
      closeModal();

      if (updatedPhotoUri && editingEntry.image) {
        try {
          const oldPhoto = new File(editingEntry.image);
          if (oldPhoto.exists) {
            oldPhoto.delete();
          }
        } catch (error) {
          console.error("Unable to remove the replaced photo:", error);
        }
      }
    } catch (error) {
      console.error("Unable to update treat:", error);
      Alert.alert("Update Error", "Unable to update this treat.");

      if (updatedPhotoUri) {
        try {
          const file = new File(updatedPhotoUri);
          if (file.exists) {
            file.delete();
          }
        } catch (cleanupError) {
          console.error("Unable to remove the unsaved photo:", cleanupError);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  function deleteTreat(id) {
    Alert.alert("Delete Treat", "Are you sure you want to delete this treat?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const entry = entries.find((item) => item.id === id);

            const updatedEntries = entries.filter((item) => item.id !== id);

            await AsyncStorage.setItem(
              STORAGE_KEY,
              JSON.stringify(updatedEntries),
            );

            setEntries(updatedEntries);

            if (entry?.image) {
              try {
                const file = new File(entry.image);
                if (file.exists) {
                  file.delete();
                }
              } catch (fileError) {
                console.error(fileError);
              }
            }
          } catch (error) {
            console.error(error);

            Alert.alert("Delete Error", "Unable to delete this treat.");
          }
        },
      },
    ]);
  }

  function openModal() {
    setEditingEntry(null);
    setPhoto(null);
    setTitle("");
    setDescription("");
    setCategory(null);
    setLocation(null);
    setModalVisible(true);
  }

  function openEditModal(entry) {
    setEditingEntry(entry);
    setPhoto(null);
    setTitle(entry.title);
    setDescription(entry.description ?? "");
    setCategory(entry.category ?? null);
    setLocation(null);
    setModalVisible(true);
  }

  function closeModal() {
    setModalVisible(false);
    setEditingEntry(null);
    setPhoto(null);
    setTitle("");
    setDescription("");
    setCategory(null);
    setLocation(null);
  }

  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function renderTreat({ item }) {
    return (
      <View style={styles.card}>
        <Image source={{ uri: item.image }} style={styles.cardImage} />
        <View style={styles.cardContent}>
          <Text style={styles.cardDate}>{formatDate(item.date)}</Text>
          <Text style={styles.cardTitle}>{item.title}</Text>
          {item.category ? (
            <Text style={styles.categoryBadge}>{item.category}</Text>
          ) : null}
          {item.description ? (
            <Text style={styles.cardDescription}>{item.description}</Text>
          ) : null}

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.updateButton}
              onPress={() => openEditModal(item)}
            >
              <Ionicons name="create-outline" size={16} color="white" />
              <Text style={styles.updateText}>Update</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => deleteTreat(item.id)}
            >
              <Ionicons name="trash-outline" size={16} color="#8B0000" />
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          </View>
          {item.latitude != null && item.longitude != null && (
            <View style={styles.locationContainer}>
              <Ionicons name="location-outline" size={18} color="white" />

              <Text style={styles.locationText}>
                {item.latitude.toFixed(6)}, {` `} {item.longitude.toFixed(6)}
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  // login functions

  function getAuthErrorMessage(error) {
    const messages = {
      "auth/invalid-email": "Enter a valid email address.",
      "auth/email-already-in-use": "An account with this email already exists.",
      "auth/weak-password":
        "Choose a stronger password (at least 6 characters).",
      "auth/user-not-found": "No account was found with this email.",
      "auth/invalid-credential": "Email or password is incorrect.",
      "auth/wrong-password": "Email or password is incorrect.",
      "auth/operation-not-allowed":
        "Email/password sign-in is disabled. Enable it in Firebase Console under Authentication > Sign-in method.",
    };

    return messages[error?.code] ?? error?.message ?? "Please try again.";
  }

  // Sign Up
  const handleSignUp = async () => {
    if (authLoading) return;
    if (!email.trim() || !password) {
      Alert.alert("Missing information", "Enter your email and password.");
      return;
    }

    setAuthLoading(true);
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
      setEmail("");
      setPassword("");
    } catch (error) {
      console.error("Firebase sign-up failed:", error);
      Alert.alert("Sign up failed", getAuthErrorMessage(error));
    } finally {
      setAuthLoading(false);
    }
  };

  // Log in
  const handleLogin = async () => {
    if (authLoading) return;
    if (!email.trim() || !password) {
      Alert.alert("Missing information", "Enter your email and password.");
      return;
    }

    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setEmail("");
      setPassword("");
    } catch (error) {
      console.error("Firebase login failed:", error);
      Alert.alert("Login failed", getAuthErrorMessage(error));
    } finally {
      setAuthLoading(false);
    }
  };

  // Log out
  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.log(error);
    }
  };

  // Login screen
  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loginContainer}>
          <Text style={styles.loginTitle}> Cafegraphic</Text>
          <Text style={styles.loginTagline}>Click • Clink • Drink</Text>
          <Image
            source={require("../../assets/images/cafegraphic icon.png")}
            style={{ width: 200, height: 200, marginTop: 20 }}
          ></Image>
          <Text style={styles.loginSubtitle}>Sign in for treats!</Text>
          <TextInput
            style={styles.loginInput}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Email"
            placeholderTextColor="#D8C8BC"
            editable={!authLoading}
          ></TextInput>
          <TextInput
            style={styles.loginInput}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            keyboardType="default"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Password"
            placeholderTextColor="#D8C8BC"
            editable={!authLoading}
          ></TextInput>

          <Pressable
            style={styles.loginButton}
            onPress={handleLogin}
            disabled={authLoading}
          >
            <Text style={styles.loginButtonText}>
              {authLoading ? "Please wait..." : "Login"}
            </Text>
          </Pressable>

          <Pressable
            style={styles.createAccountButton}
            onPress={handleSignUp}
            disabled={authLoading}
          >
            <Text style={styles.createAccountButtonText}>Sign Up</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // Main app screen //////////////////////////////////////////////

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <Image
            source={require("../../assets/images/cafegraphic icon.png")}
            style={styles.headerImage}
          />
          <View>
            <Text style={styles.heading}>Cafegraphic</Text>
            <Text style={styles.tagline}>Click • Clink • Drink </Text>
          </View>
        </View>
        <Pressable onPress={handleLogout}>
          <Text style={styles.loginButtonText}>Logout</Text>
        </Pressable>
      </View>

      <View style={styles.addButtonContainer}>
        <View>
          <TouchableOpacity style={styles.addButton} onPress={openModal}>
            <Ionicons name="add" size={28} color="#35251D" />
          </TouchableOpacity>
        </View>
      </View>
      {/* Journal Entries */}

      {loading ? (
        <ActivityIndicator
          size="large"
          color="white"
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={entries}
          numColumns={2}
          columnWrapperStyle={styles.cardRow}
          keyExtractor={(item) => item.id}
          renderItem={renderTreat}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="cafe-outline" size={70} color="white" />
              <Text style={styles.emptyTitle}>Click the + to add treats!</Text>
            </View>
          }
        />
      )}
      {/* New entry Modal */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={closeModal}
      >
        <SafeAreaView style={styles.modalContainer}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={closeModal} disabled={saving}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <Text style={styles.modalTitle}>
                {editingEntry ? "Edit Treat" : "New Treat"}
              </Text>

              <TouchableOpacity
                onPress={editingEntry ? updateTreat : saveTreat}
                disabled={saving}
              >
                <Text style={styles.saveText}>
                  {saving
                    ? editingEntry
                      ? "Updating..."
                      : "Saving..."
                    : editingEntry
                      ? "Update"
                      : "Save"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Entry Form */}
            <ScrollView
              contentContainerStyle={styles.form}
              keyboardShouldPersistTaps="handled"
            >
              {/* Photo Preview */}
              {photo || editingEntry ? (
                <Image
                  source={{ uri: photo?.uri ?? editingEntry.image }}
                  style={styles.previewImage}
                />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons name="cafe-outline" size={55} color="white" />

                  <Text style={styles.placeholderText}>Add a treat</Text>
                </View>
              )}

              {/* Camera and Library Buttons */}
              <View style={styles.photoButtons}>
                <TouchableOpacity
                  style={styles.photoButton}
                  onPress={takePhoto}
                  disabled={saving}
                >
                  <Ionicons name="camera-outline" size={22} color="#FFFFFF" />

                  <Text style={styles.photoButtonText}>Camera</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.photoButton}
                  onPress={choosePhoto}
                  disabled={saving}
                >
                  <Ionicons name="images-outline" size={22} color="#FFFFFF" />

                  <Text style={styles.photoButtonText}>Library</Text>
                </TouchableOpacity>
              </View>

              {/* Title Field */}
              <Text style={styles.label}>Title</Text>

              <TextInput
                style={styles.input}
                placeholder="What's this treat called?"
                value={title}
                onChangeText={setTitle}
                maxLength={100}
                editable={!saving}
              />

              {/* Category Buttons Filter */}
              <Text style={styles.label}>Category</Text>
              <View style={styles.categoryButtons}>
                {CATEGORIES.map((item) => {
                  const selected = category === item;

                  return (
                    <TouchableOpacity
                      key={item}
                      style={[
                        styles.categoryButton,
                        selected && styles.categoryButtonSelected,
                      ]}
                      onPress={() => setCategory(item)}
                      disabled={saving}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                    >
                      <Text
                        style={[
                          styles.categoryButtonText,
                          selected && styles.categoryButtonTextSelected,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Description Field */}
              <Text style={styles.label}>Description</Text>

              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Write about this moment..."
                value={description}
                onChangeText={setDescription}
                multiline
                textAlignVertical="top"
                editable={!saving}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#35251D",
  },

  // Login Screen Styles

  loginContainer: {
    flex: 1,
    backgroundColor: "#35251D",
    justifyContent: "center",
    alignItems: "center",
  },
  loginTitle: {
    fontSize: 45,
    fontWeight: "bold",
    fontFamily: "Times New Roman",
    color: "#FFFFFF",
  },
  loginTagline: {
    fontSize: 20,
    color: "#FFFFFF",
    fontFamily: "Roboto",
    marginTop: 5,
  },
  loginSubtitle: {
    fontSize: 18,
    color: "#FFFFFF",
    marginTop: 20,
    fontFamily: "Roboto",
  },
  loginInput: {
    height: 40,
    width: 250,
    borderColor: "#FFFFFF",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    marginTop: 10,
    fontFamily: "Roboto",
    color: "#FFFFFF",
  },

  loginPlaceholder: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Roboto",
  },

  loginButton: {
    backgroundColor: "#AF8562",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginTop: 40,
    width: 250,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: "Roboto",
  },
  createAccountButton: {
    backgroundColor: "#35251D",
    borderWidth: 1,
    borderColor: "#AF8562",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginTop: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 250,
  },
  createAccountButtonText: {
    color: "#AF8562",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: "Roboto",
  },

  // Main App Styles ///////////////////////////////

  headerImage: {
    width: 50,
    height: 50,
  },
  headerBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 20,
  },
  heading: {
    fontSize: 35,
    fontWeight: "bold",
    fontFamily: "Times New Roman",
    color: "#FFFFFF",
  },
  tagline: {
    fontSize: 14,
    color: "#FFFFFF",
    fontFamily: "Roboto",
  },
  addButtonContainer: {
    position: "absolute",
    bottom: 30,
    right: 30,
    zIndex: 10,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F4E8D7",
    justifyContent: "center",
    alignItems: "center",
  },

  list: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 40,
    flexGrow: 1,
  },

  cardRow: {
    gap: 12,
  },

  card: {
    width: 180,
    backgroundColor: "#AF8562",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16,
    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 3,
    },
  },

  cardImage: {
    width: "100%",
    height: 200,
  },

  cardContent: {
    padding: 12,
  },

  cardDate: {
    fontSize: 12,
    color: "#F4E8D7",
    marginBottom: 6,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "white",
    marginBottom: 8,
  },

  cardDescription: {
    fontSize: 15,
    color: "#F4E8D7",
    lineHeight: 23,
    marginBottom: 12,
  },

  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    gap: 6,
  },

  updateButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 6,
  },

  updateText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },

  deleteButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 6,
  },

  deleteText: {
    color: "#8B0000",
    fontSize: 12,
    fontWeight: "600",
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "white",
    marginTop: 5,
  },

  // Modal Styles //////////////////////////////////////

  modalContainer: {
    flex: 1,
    backgroundColor: "#35251D",
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#35251D",
    borderBottomWidth: 1,
    borderBottomColor: "#AF8562",
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "white",
  },

  cancelText: {
    fontSize: 16,
    color: "#F4E8D7",
  },

  saveText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#F4E8D7",
  },

  form: {
    padding: 20,
    paddingBottom: 50,
  },

  photoPlaceholder: {
    height: 230,
    borderRadius: 14,

    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#F4E8D7",
  },

  placeholderText: {
    color: "#F4E8D7",
    marginTop: 12,
    fontSize: 15,
  },

  previewImage: {
    width: "100%",
    height: 230,
    borderRadius: 14,
  },

  photoButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
    marginBottom: 28,
  },

  photoButton: {
    flex: 1,
    backgroundColor: "#AF8562",
    paddingVertical: 14,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  photoButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },

  label: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#F4E8D7",
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE5E6",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 22,
    color: "#243E43",
  },

  textArea: {
    height: 140,
    paddingTop: 14,
  },

  categoryButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 22,
    color: "#F4E8D7",
  },

  categoryButton: {
    color: "#F4E8D7",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#F4E8D7",
    borderRadius: 20,
  },

  categoryButtonSelected: {
    backgroundColor: "#AF8562",
  },

  categoryButtonText: {
    color: "#F4E8D7",
  },

  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E4E9E8",
  },
});
