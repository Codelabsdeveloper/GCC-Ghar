import { homeFor } from "@apniva/shared";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from "react-native";

const apiUrl = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000/api/v1";

type Me = { displayName: string; permissions: string[] };
type Booking = { id: string; referenceCode: string; status: string; service: { name: string } };

export default function App() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [message, setMessage] = useState("Sign in with the same account you use on the web.");

  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
    });
    const body = await response.json();
    if (!response.ok || body.success === false) throw new Error(body.error?.message || "Request failed");
    return body.data as T;
  }

  async function signIn() {
    try {
      const result = await call<{ accessToken?: string; mfaRequired?: boolean }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      if (!result.accessToken) {
        setMessage("This account uses an authenticator. Finish sign-in on the web for now.");
        return;
      }
      setToken(result.accessToken);
      const profile = await fetch(`${apiUrl}/auth/me`, { headers: { Authorization: `Bearer ${result.accessToken}` } }).then((response) => response.json());
      const person = profile.data as Me;
      setMe(person);
      const home = homeFor(person.permissions);
      if (home === "/app") {
        const list = await fetch(`${apiUrl}/bookings`, { headers: { Authorization: `Bearer ${result.accessToken}` } }).then((response) => response.json());
        setBookings(list.data?.items || []);
      }
      setMessage(home === "/app" ? "Your open requests" : `This account opens ${home} on the web. The mobile app currently shows the customer home.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in failed.");
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F7F9FC" }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
        <Text style={{ color: "#17365D", fontSize: 32, fontWeight: "700" }}>APNIVA</Text>
        <Text style={{ color: "#1F2937" }}>Wherever You Are, We're There at Home.</Text>
        {me ? <Text style={{ color: "#17365D", fontSize: 20 }}>{me.displayName}</Text> : null}
        {!token ? (
          <View style={{ gap: 10 }}>
            <TextInput autoCapitalize="none" placeholder="Email or mobile" value={identifier} onChangeText={setIdentifier} style={field} />
            <TextInput secureTextEntry placeholder="Password" value={password} onChangeText={setPassword} style={field} />
            <Pressable onPress={signIn} style={{ backgroundColor: "#FF8C00", borderRadius: 12, padding: 14 }}>
              <Text style={{ color: "white", textAlign: "center", fontWeight: "700" }}>Sign in</Text>
            </Pressable>
          </View>
        ) : null}
        {bookings.map((item) => (
          <View key={item.id} style={{ backgroundColor: "white", borderRadius: 16, padding: 14 }}>
            <Text style={{ color: "#17365D", fontWeight: "700" }}>{item.service.name}</Text>
            <Text style={{ color: "#1F2937" }}>{item.referenceCode} · {item.status}</Text>
          </View>
        ))}
        <Text style={{ color: "#1F2937" }}>{message}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const field = { backgroundColor: "white", borderRadius: 12, padding: 14, borderWidth: 1, borderColor: "#E5E7EB" };
