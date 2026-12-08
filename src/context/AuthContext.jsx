import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { endStaffAuditSession, startStaffAuditSession, touchStaffAuditSession } from '../lib/dbHelper';
import { isDemoMode } from '../lib/runtimeMode';

const AuthContext = createContext();
const STAFF_SESSION_KEY = 'rme_staff_audit_session';

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionStartRef = useRef(null);
  const profileRequestRef = useRef(0);

  useEffect(() => {
    if (isDemoMode) {
      const savedUser = localStorage.getItem('demo_user');
      const savedData = localStorage.getItem('demo_user_data');
      if (savedUser && savedData) {
        setCurrentUser(JSON.parse(savedUser));
        setUserData(JSON.parse(savedData));
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        const requestId = ++profileRequestRef.current;
        try {
          const token = await user.getIdToken();
          const res = await fetch(`/api/users/${user.uid}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            if (requestId === profileRequestRef.current) setUserData(data);
          } else if (res.status === 404) {
            if (requestId === profileRequestRef.current) setUserData(null);
          } else {
            throw new Error(`Unable to load account profile (${res.status}).`);
          }
        } catch (error) {
          console.error("Error fetching user data from MySQL:", error);
          if (requestId === profileRequestRef.current) setUserData(null);
        }
      } else {
        profileRequestRef.current += 1;
        setCurrentUser(null);
        setUserData(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!currentUser || !['employee', 'rider'].includes(userData?.role)) return;

    let activeSession;
    try {
      activeSession = JSON.parse(sessionStorage.getItem(STAFF_SESSION_KEY) || 'null');
    } catch (error) {
      console.error('Unable to read the staff audit session:', error);
    }
    if (!activeSession || activeSession.uid !== currentUser.uid) {
      const sessionId = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `staff-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      activeSession = { uid: currentUser.uid, sessionId };
      sessionStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(activeSession));
    }

    if (sessionStartRef.current?.sessionId !== activeSession.sessionId) {
      const startPromise = startStaffAuditSession({ sessionId: activeSession.sessionId, user: currentUser, userData });
      sessionStartRef.current = { sessionId: activeSession.sessionId, promise: startPromise };
      startPromise.catch(error => {
        console.error('Unable to record staff sign-in:', error);
        if (sessionStartRef.current?.sessionId === activeSession.sessionId) {
          sessionStartRef.current = null;
        }
      });
    }
    const heartbeatInterval = window.setInterval(() => {
      touchStaffAuditSession(activeSession.sessionId).catch(error => {
        console.error('Unable to update staff session activity:', error);
      });
    }, 60000);
    return () => window.clearInterval(heartbeatInterval);
  }, [currentUser, userData]);

  const login = (email, password) => {
    if (isDemoMode) {
      const lower = email.toLowerCase();
      let role = 'user';
      let name = 'Demo User';
      let phone = '+233 24 000 0000';

      if (lower === 'admin@demo.com') {
        role = 'admin';
        name = 'Demo Administrator';
      } else if (lower === 'rider@demo.com' || lower.includes('rider')) {
        role = 'rider';
        name = 'Kofi Mensah (Rider)';
        phone = '+233 24 123 4567';
      } else if (lower === 'employee@demo.com' || lower.includes('employee')) {
        role = 'employee';
        name = 'Front Desk Team';
        phone = '+233 24 123 4567';
      }

      const user = { uid: `demo-${role}-uid`, email, displayName: name };
      const data = { role, name, email, phone, address: "Demo Street, Accra" };

      setCurrentUser(user);
      setUserData(data);
      localStorage.setItem('demo_user', JSON.stringify(user));
      localStorage.setItem('demo_user_data', JSON.stringify(data));
      return Promise.resolve(user);
    }
    return signInWithEmailAndPassword(auth, email, password);
  };

  const signup = async (email, password, additionalData) => {
    if (isDemoMode) {
      const user = { uid: `demo-user-${Date.now()}`, email, displayName: additionalData.name || "Demo User" };
      const data = { role: "user", email, createdAt: new Date().toISOString(), ...additionalData };

      setCurrentUser(user);
      setUserData(data);
      localStorage.setItem('demo_user', JSON.stringify(user));
      localStorage.setItem('demo_user_data', JSON.stringify(data));
      return Promise.resolve(user);
    }

    const existingUser = auth.currentUser;
    const user = existingUser?.email?.toLowerCase() === email.trim().toLowerCase()
      ? existingUser
      : (await createUserWithEmailAndPassword(auth, email, password)).user;
    const token = await user.getIdToken();
    
    let response;
    try {
      response = await fetch('/api/users', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email,
          ...additionalData
        })
      });
    } catch (error) {
      console.error('Account profile request failed:', error);
      throw new Error('Your account was created, but its profile could not be saved. Check your connection and retry here.');
    }

    if (!response.ok) {
      const errorBody = await response.json();
      throw new Error(errorBody.error || 'Your account was created, but its profile could not be saved. Please retry here.');
    }

    const profile = await response.json();
    profileRequestRef.current += 1;
    setCurrentUser(user);
    setUserData(profile);
    return user;
  };

  const logout = async () => {
    const savedSession = JSON.parse(sessionStorage.getItem(STAFF_SESSION_KEY) || 'null');
    if (savedSession?.uid === currentUser?.uid && ['employee', 'rider'].includes(userData?.role)) {
      const pendingStart = sessionStartRef.current?.sessionId === savedSession.sessionId
        ? sessionStartRef.current.promise
        : Promise.resolve();
      await pendingStart;
      await endStaffAuditSession(savedSession.sessionId);
      sessionStorage.removeItem(STAFF_SESSION_KEY);
      sessionStartRef.current = null;
    }

    if (isDemoMode || (currentUser && currentUser.uid.startsWith('demo-'))) {
      setCurrentUser(null);
      setUserData(null);
      localStorage.removeItem('demo_user');
      localStorage.removeItem('demo_user_data');
      return;
    }
    await signOut(auth);
  };

  const updateUserData = updatedData => {
    setUserData(currentData => ({ ...currentData, ...updatedData }));
  };

  const value = {
    currentUser,
    userData,
    loading,
    login,
    signup,
    logout,
    updateUserData
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
