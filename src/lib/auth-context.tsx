"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import { collection, doc, getDoc, getDocs, limit, query, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

export type UserRole = "admin" | "staff";

interface AuthContextType {
  user: User | null;
  role: UserRole;
  loading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  role: "staff",
  loading: true,
  isAdmin: false,
  login: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

/**
 * Is there already at least one user profile?
 *
 * Only the very first account is allowed to bootstrap itself as an admin. The
 * old rule — “no profile document means admin” — meant that a staff member
 * whose profile had been deleted from Staff Management silently came back as an
 * admin the next time they signed in, because their Firebase Auth account (which
 * the browser cannot delete) was still valid.
 *
 * If the profile list cannot be read we cannot prove this is the first account,
 * so the profile is created as staff: the owner can always promote themselves
 * from the Firebase console, whereas a stray admin cannot be un-granted.
 */
async function hasAnyUserProfile(): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(db, "users"), limit(1)));
    return !snap.empty;
  } catch (error) {
    console.error("Could not check the user list:", error);
    return true;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>("staff");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      try {
        if (firebaseUser) {
          const snap = await getDoc(doc(db, "users", firebaseUser.uid));
          if (snap.exists()) {
            setRole((snap.data().role as UserRole) || "staff");
          } else {
            const role: UserRole = (await hasAnyUserProfile()) ? "staff" : "admin";
            await setDoc(doc(db, "users", firebaseUser.uid), {
              email: firebaseUser.email,
              role,
              createdAt: new Date().toISOString(),
            });
            setRole(role);
          }
        } else {
          setRole("staff");
        }
      } catch (error) {
        // A rules denial or an offline device must never leave the app parked on
        // the “Loading...” screen: fall back to the least privileged role.
        console.error("Could not resolve the user role:", error);
        setRole("staff");
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, role, loading, isAdmin: role === "admin", login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
