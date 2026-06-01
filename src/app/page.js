"use client";

import React, { useState, useEffect } from "react";
import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged 
} from "firebase/auth";
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  getDocs, 
  addDoc,
  updateDoc 
} from "firebase/firestore";
import { auth, db, googleProvider } from "../firebase";
import { translations } from "../i18n";
import { courseData } from "../courseData";

export default function Home() {
  const [user, setUser] = useState(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState("en"); // Toggle for course content
  
  // Navigation / Router state
  const [currentRoute, setCurrentRoute] = useState("/"); // "/" or "/course" or "/admin"
  
  // Admin Page States
  const [adminPassword, setAdminPassword] = useState("");
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminTargetEmail, setAdminTargetEmail] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [allWaitlist, setAllWaitlist] = useState([]);
  const [adminMessage, setAdminMessage] = useState("");

  // Waitlist Form States
  const [waitlistName, setWaitlistName] = useState("");
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistFb, setWaitlistFb] = useState("");
  const [isSubmittingWaitlist, setIsSubmittingWaitlist] = useState(false);
  const [waitlistJoined, setWaitlistJoined] = useState(false);

  // Course Dashboard States
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [showUnlockModal, setShowUnlockModal] = useState(false);

  // Sync hash routing
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === "#/admin") {
        setCurrentRoute("/admin");
      } else if (hash === "#/course") {
        setCurrentRoute("/course");
      } else {
        setCurrentRoute("/");
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    handleHashChange();

    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Check if user already joined waitlist from localStorage
  useEffect(() => {
    const joined = localStorage.getItem("waitlistJoined");
    if (joined === "true") {
      setWaitlistJoined(true);
    }
  }, []);

  // Listen to Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        const userRef = doc(db, "users", currentUser.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const userData = userSnap.data();
          setHasAccess(userData.hasAccess === true);
        } else {
          await setDoc(userRef, {
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            hasAccess: false,
            createdAt: new Date().toISOString()
          });
          setHasAccess(false);
        }
      } else {
        setUser(null);
        setHasAccess(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Fetch users & waitlist list for Admin panel
  const fetchAdminData = async () => {
    try {
      const usersCol = collection(db, "users");
      const usersSnapshot = await getDocs(usersCol);
      const userList = usersSnapshot.docs.map(doc => doc.data());
      setAllUsers(userList);

      const waitlistCol = collection(db, "waitlist");
      const waitlistSnapshot = await getDocs(waitlistCol);
      const waitlistList = waitlistSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      waitlistList.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setAllWaitlist(waitlistList);
    } catch (err) {
      console.error("Error fetching admin data: ", err);
    }
  };

  useEffect(() => {
    if (isAdminAuthenticated) {
      fetchAdminData();
    }
  }, [isAdminAuthenticated]);

  // Google Authentication Sign In
  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      const result = await signInWithPopup(auth, googleProvider);
      window.location.hash = "#/course";
    } catch (error) {
      console.error("Google Auth failed: ", error);
      alert("Sign-in failed. Please try again.");
      setLoading(false);
    }
  };

  // Sign Out function
  const handleSignOut = async () => {
    await signOut(auth);
    window.location.hash = "";
  };

  // Waitlist form submission
  const handleWaitlistSubmit = async (e) => {
    e.preventDefault();
    if (!waitlistName || !waitlistEmail || !waitlistFb) {
      alert("Please fill in all fields.");
      return;
    }

    setIsSubmittingWaitlist(true);
    try {
      await addDoc(collection(db, "waitlist"), {
        name: waitlistName,
        email: waitlistEmail,
        facebook: waitlistFb,
        createdAt: new Date().toISOString()
      });

      setWaitlistJoined(true);
      localStorage.setItem("waitlistJoined", "true");
      setWaitlistName("");
      setWaitlistEmail("");
      setWaitlistFb("");
    } catch (error) {
      console.error("Error joining waitlist: ", error);
      alert("Failed to submit. Please try again.");
    } finally {
      setIsSubmittingWaitlist(false);
    }
  };

  // Admin access granting
  const handleSetAccess = async (targetEmail, grantStatus) => {
    if (!targetEmail) {
      setAdminMessage("Please enter a valid email address.");
      return;
    }
    
    try {
      const usersCol = collection(db, "users");
      const usersSnapshot = await getDocs(usersCol);
      let foundUser = null;
      let docId = null;

      usersSnapshot.forEach((userDoc) => {
        if (userDoc.data().email?.toLowerCase() === targetEmail.toLowerCase()) {
          foundUser = userDoc.data();
          docId = userDoc.id;
        }
      });

      if (!foundUser) {
        setAdminMessage(`No registered Google account found with email: ${targetEmail}`);
        return;
      }

      const userRef = doc(db, "users", docId);
      await updateDoc(userRef, { hasAccess: grantStatus });
      setAdminMessage(`Successfully ${grantStatus ? "Granted" : "Revoked"} access for ${targetEmail}`);
      setAdminTargetEmail("");
      fetchAdminData();
    } catch (error) {
      console.error(error);
      setAdminMessage("Error updating user status.");
    }
  };

  // Admin authentication verification
  const handleAdminVerify = (e) => {
    e.preventDefault();
    if (adminPassword === "pinoyaihustle2024") {
      setIsAdminAuthenticated(true);
      setAdminMessage("");
    } else {
      alert("Incorrect admin password.");
    }
  };

  // Translation helper
  const t = (key) => {
    return translations.en[key] || key;
  };

  // Switch Language Helper for course contents
  const toggleLanguage = () => {
    setLang(lang === "en" ? "tl" : "en");
  };

  // FB Redirect link
  const fbLink = "https://www.facebook.com/Fanams123";

  if (loading) {
    return (
      <div style={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center", backgroundColor: "#07070b" }}>
        <div style={{ color: "#ff6b2c", fontFamily: "Space Grotesk", fontSize: "1.5rem", fontWeight: "600" }}>
          Loading PINOY AI HUSTLE...
        </div>
      </div>
    );
  }

  // --- VIEW: ADMIN PANEL ---
  if (currentRoute === "/admin") {
    return (
      <div style={{ minHeight: "100vh", padding: "40px 20px" }} className="animate-fade-in">
        <div style={{ maxWidth: "900px", margin: "0 auto" }}>
          
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "30px" }}>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "2rem" }} className="text-gradient-orange">
              {t("adminTitle")}
            </h1>
            <button className="btn-secondary" onClick={() => { window.location.hash = ""; }}>
              Go Back
            </button>
          </div>

          {!isAdminAuthenticated ? (
            <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
              <h2 style={{ marginBottom: "20px", fontFamily: "var(--font-display)" }}>{t("adminEnterPassword")}</h2>
              <form onSubmit={handleAdminVerify} style={{ display: "flex", gap: "10px", justifyContent: "center", maxWidth: "400px", margin: "0 auto" }}>
                <input 
                  type="password" 
                  className="form-input" 
                  placeholder={t("adminPasswordPlaceholder")}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn-primary">{t("adminSubmit")}</button>
              </form>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
              
              {/* Access Panel */}
              <div className="glass-card" style={{ padding: "30px" }}>
                <h3 style={{ marginBottom: "20px", fontFamily: "var(--font-display)" }}>Activate Google Enrollee</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                  <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                    When a user logs in with Google on the page, type their Google email here to instantly unlock the course modules for them.
                  </p>
                  <input 
                    type="email" 
                    className="form-input" 
                    placeholder="Enrollee's Google email"
                    value={adminTargetEmail}
                    onChange={(e) => setAdminTargetEmail(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: "10px" }}>
                    <button className="btn-primary" style={{ flex: 1 }} onClick={() => handleSetAccess(adminTargetEmail, true)}>
                      {t("adminGrantAccess")}
                    </button>
                    <button className="btn-secondary" style={{ flex: 1 }} onClick={() => handleSetAccess(adminTargetEmail, false)}>
                      {t("adminRevokeAccess")}
                    </button>
                  </div>
                </div>
                {adminMessage && (
                  <p style={{ marginTop: "15px", color: "#ffaa7d", fontWeight: "600" }}>{adminMessage}</p>
                )}
              </div>

              {/* Waitlist Submissions */}
              <div className="glass-card" style={{ padding: "30px" }}>
                <h3 style={{ marginBottom: "20px", fontFamily: "var(--font-display)" }}>Waitlist Leads ({allWaitlist.length})</h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-card)", color: "var(--text-secondary)" }}>
                        <th style={{ padding: "10px" }}>Name</th>
                        <th style={{ padding: "10px" }}>Email</th>
                        <th style={{ padding: "10px" }}>Facebook Contact</th>
                        <th style={{ padding: "10px" }}>Joined At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allWaitlist.map((lead, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid var(--border-card)" }}>
                          <td style={{ padding: "10px", fontWeight: "600" }}>{lead.name}</td>
                          <td style={{ padding: "10px" }}>{lead.email}</td>
                          <td style={{ padding: "10px" }}>
                            <a 
                              href={lead.facebook.startsWith("http") ? lead.facebook : `https://facebook.com/${lead.facebook}`} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              style={{ color: "var(--primary)", textDecoration: "underline" }}
                            >
                              {lead.facebook}
                            </a>
                          </td>
                          <td style={{ padding: "10px", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                            {new Date(lead.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Users List */}
              <div className="glass-card" style={{ padding: "30px" }}>
                <h3 style={{ marginBottom: "20px", fontFamily: "var(--font-display)" }}>Registered Google Accounts ({allUsers.length})</h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-card)", color: "var(--text-secondary)" }}>
                        <th style={{ padding: "10px" }}>Name</th>
                        <th style={{ padding: "10px" }}>Email</th>
                        <th style={{ padding: "10px" }}>Access</th>
                        <th style={{ padding: "10px" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allUsers.map((u, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid var(--border-card)" }}>
                          <td style={{ padding: "10px" }}>{u.displayName || "N/A"}</td>
                          <td style={{ padding: "10px" }}>{u.email}</td>
                          <td style={{ padding: "10px" }}>
                            <span style={{ 
                              padding: "4px 8px", 
                              borderRadius: "6px", 
                              fontSize: "0.85rem",
                              backgroundColor: u.hasAccess ? "rgba(74, 222, 128, 0.15)" : "rgba(239, 68, 68, 0.15)",
                              color: u.hasAccess ? "#4ade80" : "#ef4444"
                            }}>
                              {u.hasAccess ? t("statusHasAccess") : t("statusNoAccess")}
                            </span>
                          </td>
                          <td style={{ padding: "10px" }}>
                            {u.hasAccess ? (
                              <button 
                                style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "0.9rem" }}
                                onClick={() => handleSetAccess(u.email, false)}
                              >
                                Revoke
                              </button>
                            ) : (
                              <button 
                                style={{ background: "none", border: "none", color: "#4ade80", cursor: "pointer", fontSize: "0.9rem" }}
                                onClick={() => handleSetAccess(u.email, true)}
                              >
                                Grant
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    );
  }

  // --- VIEW: COURSE DASHBOARD (With preview locking strategy) ---
  if (currentRoute === "/course") {
    if (!user) {
      window.location.hash = "";
      return null;
    }

    const activeModule = courseData.modules[activeModuleIndex];
    const activeLesson = activeModule.lessons[activeLessonIndex];

    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }} className="animate-fade-in">
        {/* Course Header */}
        <header style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center", 
          padding: "20px 40px", 
          borderBottom: "1px solid var(--border-card)",
          backdropFilter: "blur(10px)",
          position: "sticky",
          top: 0,
          zIndex: 100,
          background: "rgba(7, 7, 11, 0.8)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <img src="/logo.jpg" alt="PINOY AI HUSTLE Logo" style={{ width: "32px", height: "32px", borderRadius: "6px" }} />
            <span style={{ fontFamily: "var(--font-display)", fontWeight: "800", fontSize: "1.3rem" }}>
              PINOY AI HUSTLE
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            {hasAccess && (
              <button className="btn-secondary" style={{ padding: "8px 16px" }} onClick={toggleLanguage}>
                {lang === "en" ? "Translate to Tagalog 🇵🇭" : "Translate to English 🇺🇸"}
              </button>
            )}
            <button className="btn-secondary" style={{ padding: "8px 16px", borderColor: "rgba(239, 68, 68, 0.4)" }} onClick={handleSignOut}>
              {t("logout")}
            </button>
          </div>
        </header>

        {/* Dashboard split layout */}
        <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
          {/* Sidebar */}
          <aside style={{ 
            width: "320px", 
            borderRight: "1px solid var(--border-card)", 
            padding: "25px",
            overflowY: "auto",
            backgroundColor: "rgba(255, 255, 255, 0.01)"
          }}>
            <h2 style={{ fontSize: "1.2rem", fontFamily: "var(--font-display)", marginBottom: "20px" }}>
              {t("dashboard")}
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {courseData.modules.map((mod, modIdx) => (
                <div key={modIdx}>
                  <h3 style={{ 
                    fontSize: "0.9rem", 
                    color: "var(--text-secondary)", 
                    fontWeight: "600", 
                    marginBottom: "10px",
                    letterSpacing: "0.5px"
                  }}>
                    {mod.title}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    {mod.lessons.map((les, lesIdx) => {
                      const isActive = modIdx === activeModuleIndex && lesIdx === activeLessonIndex;
                      return (
                        <button 
                          key={lesIdx}
                          onClick={() => {
                            setActiveModuleIndex(modIdx);
                            setActiveLessonIndex(lesIdx);
                            if (!hasAccess) {
                              setShowUnlockModal(true);
                            }
                          }}
                          style={{
                            width: "100%",
                            textAlign: "left",
                            padding: "10px 12px",
                            borderRadius: "8px",
                            backgroundColor: isActive ? "var(--primary-soft)" : "transparent",
                            border: isActive ? "1px solid var(--primary)" : "1px solid transparent",
                            color: isActive ? "#fff" : "var(--text-secondary)",
                            cursor: "pointer",
                            fontSize: "0.9rem",
                            transition: "all 0.2s ease",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                          }}
                        >
                          <span>{les.title}</span>
                          {!hasAccess && <span style={{ fontSize: "0.85rem" }}>🔒</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* Main Lesson Body */}
          <main style={{ flex: 1, padding: "40px", overflowY: "auto", position: "relative" }}>
            <div style={{ maxWidth: "800px", margin: "0 auto" }} className={!hasAccess ? "locked-container" : ""}>
              
              <span style={{ fontSize: "0.85rem", color: "var(--primary)", fontWeight: "600", letterSpacing: "1px", textTransform: "uppercase" }}>
                {activeModule.title}
              </span>
              <h1 style={{ fontSize: "2.4rem", fontFamily: "var(--font-display)", marginTop: "10px", marginBottom: "30px" }} className="text-gradient">
                {activeLesson.title}
              </h1>

              {/* Course text Content */}
              <div style={{ 
                fontSize: "1.1rem", 
                lineHeight: "1.8", 
                color: "#e2e2e9", 
                whiteSpace: "pre-line",
                display: "flex",
                flexDirection: "column",
                gap: "20px",
                filter: !hasAccess ? "blur(3px)" : "none",
                pointerEvents: !hasAccess ? "none" : "auto",
                userSelect: !hasAccess ? "none" : "auto"
              }}>
                {hasAccess ? (activeLesson.content[lang] || activeLesson.content.en) : (activeLesson.content.en)}
              </div>

              {/* Key Takeaways */}
              {hasAccess && activeLesson.takeaways && (
                <div className="glass-card" style={{ marginTop: "40px", padding: "25px", borderLeft: "4px solid var(--primary)" }}>
                  <h3 style={{ fontFamily: "var(--font-display)", marginBottom: "15px", display: "flex", alignItems: "center", gap: "10px" }}>
                    <span>🎯</span> {t("keyTakeaways")}
                  </h3>
                  <ul style={{ listStyleType: "none", padding: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                    {(activeLesson.takeaways[lang] || activeLesson.takeaways.en).map((item, index) => (
                      <li key={index} style={{ display: "flex", gap: "10px", alignItems: "flex-start", color: "var(--text-secondary)" }}>
                        <span style={{ color: "var(--primary)", fontWeight: "bold" }}>✓</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* If user is not unlocked, overlay locked banner */}
              {!hasAccess && (
                <div className="locked-overlay">
                  <div className="glass-card" style={{ padding: "40px", maxWidth: "500px", border: "1px solid var(--primary)", boxShadow: "0 0 30px rgba(255, 107, 44, 0.25)" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "15px" }}>🔒</div>
                    <h2 style={{ fontFamily: "var(--font-display)", marginBottom: "15px" }}>
                      {translations[lang]?.lockedLessonTitle || translations.en.lockedLessonTitle}
                    </h2>
                    <p style={{ color: "var(--text-secondary)", marginBottom: "25px", fontSize: "0.95rem" }}>
                      {translations[lang]?.lockedLessonDesc || translations.en.lockedLessonDesc}
                    </p>
                    <div className="glass-card" style={{ padding: "12px", marginBottom: "25px", border: "1px dashed var(--border-orange)", background: "rgba(0,0,0,0.3)" }}>
                      <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>Your Registered Email:</span>
                      <p style={{ fontSize: "1rem", fontWeight: "700", color: "#fff", marginTop: "3px" }}>{user.email}</p>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <a href={fbLink} target="_blank" rel="noopener noreferrer" className="btn-primary">
                        {translations[lang]?.lockedCta || translations.en.lockedCta}
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Navigation */}
              {hasAccess && (
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "50px", paddingTop: "20px", borderTop: "1px solid var(--border-card)" }}>
                  <button 
                    className="btn-secondary"
                    disabled={activeModuleIndex === 0 && activeLessonIndex === 0}
                    onClick={() => {
                      if (activeLessonIndex > 0) {
                        setActiveLessonIndex(activeLessonIndex - 1);
                      } else if (activeModuleIndex > 0) {
                        const prevModIdx = activeModuleIndex - 1;
                        setActiveModuleIndex(prevModIdx);
                        setActiveLessonIndex(courseData.modules[prevModIdx].lessons.length - 1);
                      }
                    }}
                    style={{ opacity: (activeModuleIndex === 0 && activeLessonIndex === 0) ? 0.4 : 1 }}
                  >
                    ← {t("prevLesson")}
                  </button>

                  <button 
                    className="btn-primary"
                    disabled={
                      activeModuleIndex === courseData.modules.length - 1 &&
                      activeLessonIndex === courseData.modules[activeModuleIndex].lessons.length - 1
                    }
                    onClick={() => {
                      if (activeLessonIndex < activeModule.lessons.length - 1) {
                        setActiveLessonIndex(activeLessonIndex + 1);
                      } else if (activeModuleIndex < courseData.modules.length - 1) {
                        setActiveModuleIndex(activeModuleIndex + 1);
                        setActiveLessonIndex(0);
                      }
                    }}
                    style={{
                      opacity: (
                        activeModuleIndex === courseData.modules.length - 1 &&
                        activeLessonIndex === courseData.modules[activeModuleIndex].lessons.length - 1
                      ) ? 0.4 : 1
                    }}
                  >
                    {t("nextLesson")} →
                  </button>
                </div>
              )}

            </div>
          </main>
        </div>

        {/* Dynamic Locked Click Popup modal */}
        {showUnlockModal && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px"
          }}>
            <div className="glass-card animate-fade-in" style={{ padding: "40px", maxWidth: "450px", width: "100%", textAlign: "center", border: "1px solid var(--border-orange)" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "15px" }}>🔒</div>
              <h2 style={{ fontFamily: "var(--font-display)", marginBottom: "15px" }}>Unlock Full Access</h2>
              <p style={{ color: "var(--text-secondary)", marginBottom: "25px", fontSize: "0.95rem" }}>
                Send a quick message with your registration email <strong>{user.email}</strong> to finalize activation.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <a href={fbLink} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  Message on Facebook Messenger
                </a>
                <button className="btn-secondary" onClick={() => setShowUnlockModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- VIEW: LANDING PAGE (Clean, high-ticket, waitlist capture) ---
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }} className="animate-fade-in">
      
      {/* Header bar */}
      <header style={{ 
        display: "flex", 
        justifyContent: "space-between", 
        alignItems: "center", 
        padding: "25px 40px", 
        borderBottom: "1px solid rgba(255,255,255,0.05)" 
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <img src="/logo.jpg" alt="PINOY AI HUSTLE Logo" style={{ width: "32px", height: "32px", borderRadius: "6px" }} />
          <span style={{ fontFamily: "var(--font-display)", fontWeight: "800", fontSize: "1.4rem", letterSpacing: "-0.5px" }}>
            PINOY AI HUSTLE
          </span>
        </div>

        <div>
          <button className="btn-primary" style={{ padding: "10px 24px" }} onClick={() => document.getElementById("waitlist-form")?.scrollIntoView({ behavior: "smooth" })}>
            Join Waitlist
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section style={{ 
        padding: "80px 20px 100px 20px", 
        textAlign: "center", 
        maxWidth: "900px", 
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        alignItems: "center"
      }}>
        <div style={{ 
          padding: "8px 16px", 
          borderRadius: "99px", 
          backgroundColor: "var(--primary-soft)", 
          border: "1px solid var(--border-orange)",
          color: "var(--primary)",
          fontWeight: "600",
          fontSize: "0.85rem",
          marginBottom: "30px",
          display: "inline-block",
          textTransform: "uppercase",
          letterSpacing: "1px",
          fontFamily: "var(--font-display)"
        }}>
          🇵🇭 Launch on Whop. Earn USD. Secure Financial Freedom.
        </div>

        <h1 style={{ 
          fontSize: "4.5rem", 
          lineHeight: "1.1", 
          fontFamily: "var(--font-display)", 
          fontWeight: "700",
          marginBottom: "25px",
          letterSpacing: "-1.5px"
        }} className="text-gradient">
          {t("tagline")}
        </h1>

        <p style={{ 
          fontSize: "1.25rem", 
          color: "var(--text-secondary)", 
          maxWidth: "700px", 
          lineHeight: "1.6",
          marginBottom: "45px" 
        }}>
          {t("subTagline")}
        </p>

        {/* Waitlist Form */}
        <div id="waitlist-form" className="glass-card animate-fade-in" style={{ padding: "40px", maxWidth: "550px", width: "100%", textAlign: "left" }}>
          {!waitlistJoined ? (
            <form onSubmit={handleWaitlistSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.3rem", textAlign: "center", color: "#fff", marginBottom: "5px" }}>
                Join the Early-Access Waitlist
              </h3>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", textAlign: "center", marginBottom: "10px" }}>
                Sign up below to lock in the 50% discount and get notified as soon as slots open.
              </p>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "#fff", marginBottom: "8px" }}>Full Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Full Name" 
                  value={waitlistName}
                  onChange={(e) => setWaitlistName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "#fff", marginBottom: "8px" }}>Email Address</label>
                <input 
                  type="email" 
                  className="form-input" 
                  placeholder="Email Address" 
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "#fff", marginBottom: "8px" }}>Facebook Name or Link</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Facebook Profile Link" 
                  value={waitlistFb}
                  onChange={(e) => setWaitlistFb(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn-primary" style={{ width: "100%", marginTop: "10px" }} disabled={isSubmittingWaitlist}>
                {isSubmittingWaitlist ? "Submitting..." : t("ctaMain")}
              </button>
            </form>
          ) : (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <div style={{ fontSize: "3.5rem", marginBottom: "15px" }}>🎉</div>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.5rem", color: "#fff", marginBottom: "10px" }}>
                You're on the Waitlist!
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: "1.6", marginBottom: "25px" }}>
                We've saved your spot. To jump the queue, get personal verification, and learn how to claim your slot immediately, message me on Facebook Messenger.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <a href={fbLink} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ width: "100%" }}>
                  {t("messengerCta")}
                </a>
                <button className="btn-secondary" style={{ width: "100%" }} onClick={() => setWaitlistJoined(false)}>
                  Back to Page
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* What's Inside the Course */}
      <section style={{ maxWidth: "1100px", margin: "0 auto", padding: "0 20px 80px 20px" }}>
        <h2 style={{ textAlign: "center", fontFamily: "var(--font-display)", fontSize: "2.2rem", marginBottom: "12px" }} className="text-gradient">
          {t("featuresTitle")}
        </h2>
        <p style={{ textAlign: "center", color: "var(--text-secondary)", fontSize: "1.05rem", maxWidth: "650px", margin: "0 auto 45px auto", lineHeight: "1.6" }}>
          {t("featuresSubtitle")}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "25px" }}>
          {t("features").map((feat, idx) => (
            <div key={idx} className="glass-card" style={{ padding: "30px", display: "flex", flexDirection: "column", gap: "12px", position: "relative", overflow: "hidden" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ fontSize: "2rem", lineHeight: "1" }}>{feat.emoji}</span>
                <span style={{ 
                  fontFamily: "var(--font-display)", 
                  fontSize: "0.7rem", 
                  fontWeight: "700",
                  color: "var(--primary)",
                  letterSpacing: "1.5px",
                  textTransform: "uppercase",
                  opacity: 0.7
                }}>STEP {idx + 1}</span>
              </div>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.15rem", color: "#fff" }}>
                {feat.title}
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: "1.6" }}>
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>



      {/* Footer */}
      <footer style={{ padding: "40px 20px", textAlign: "center", borderTop: "1px solid rgba(255,255,255,0.05)", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
        <p>&copy; {new Date().getFullYear()} PINOY AI HUSTLE. All rights reserved.</p>
        <p style={{ marginTop: "10px", fontSize: "0.8rem", opacity: 0.6 }}>Designed in the Philippines</p>
      </footer>

    </div>
  );
}
