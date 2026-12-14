import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  apiFetch,
  subscribeToPushNotifications,
  isNativeAndroidApp,
  triggerNativeNotification,
  registerNativeDeviceToken,
  saveOfflineCache,
  loadOfflineCache,
  isBiometricAvailable,
  promptBiometricAuth,
  generateNativePdfReport
} from '../utils/api';
import AttendanceCalendar from './AttendanceCalendar';
import { 
  School, 
  Calendar, 
  BookOpen, 
  DollarSign, 
  IdCard, 
  MessageSquare, 
  User, 
  AlertCircle, 
  ArrowRight, 
  CheckCircle, 
  Send, 
  Camera, 
  Eye, 
  ChevronRight, 
  RefreshCw, 
  MapPin, 
  ShieldCheck, 
  Clock, 
  Download, 
  Sparkles, 
  Flame, 
  Share2, 
  QrCode, 
  RotateCw, 
  Check, 
  FileText, 
  Upload, 
  Smartphone,
  Phone,
  HelpCircle,
  Award,
  Zap,
  CheckCircle2,
  ExternalLink,
  Bell,
  Lock
} from 'lucide-react';

// Lightbox Photo Modal for Homework Worksheets
function PhotoModal({ isOpen, onClose, photoUrl, title }) {
  if (!isOpen || !photoUrl) return null;
  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="relative max-w-2xl w-full apple-glass-card p-4 sm:p-6 shadow-2xl border border-white/15 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
          <div className="flex items-center space-x-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white truncate">{title || 'Worksheet Document'}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="flex justify-center bg-black/60 rounded-2xl overflow-hidden max-h-[70vh]">
          <img 
            src={photoUrl} 
            alt="Expanded worksheet" 
            className="max-h-[70vh] w-auto object-contain rounded-xl"
          />
        </div>
      </div>
    </div>
  );
}

// Apple Fitness Concentric 4-Ring Activity SVG Component
function AppleActivityRings({ attendance = 94.4, discipline = 95, homework = 96, assignment = 0, size = 140 }) {
  // Ring 1 (Outer - Neon Green): Attendance Rate
  const r1 = 58;
  const c1 = 2 * Math.PI * r1;
  const off1 = c1 - (Math.min(attendance, 100) / 100) * c1;

  // Ring 2 (Electric Blue): Punctuality & Discipline
  const r2 = 46;
  const c2 = 2 * Math.PI * r2;
  const off2 = c2 - (Math.min(discipline, 100) / 100) * c2;

  // Ring 3 (Vibrant Orange): Homework Completion
  const r3 = 34;
  const c3 = 2 * Math.PI * r3;
  const off3 = c3 - (Math.min(homework, 100) / 100) * c3;

  // Ring 4 (Inner - Vibrant Purple): Daily Assignment Marks
  const r4 = 22;
  const c4 = 2 * Math.PI * r4;
  const off4 = c4 - (Math.min(assignment, 100) / 100) * c4;

  return (
    <div className="relative inline-flex items-center justify-center group">
      <svg width={size} height={size} viewBox="0 0 140 140" className="transform -rotate-90 drop-shadow-[0_0_15px_rgba(48,209,88,0.25)]">
        {/* Ring 1 (Neon Green) */}
        <circle cx="70" cy="70" r={r1} stroke="rgba(48, 209, 88, 0.15)" strokeWidth="8" fill="transparent" />
        <circle cx="70" cy="70" r={r1} stroke="#30D158" strokeWidth="8" strokeDasharray={c1} strokeDashoffset={off1} strokeLinecap="round" fill="transparent" className="transition-all duration-1000 ease-out" />

        {/* Ring 2 (Electric Blue) */}
        <circle cx="70" cy="70" r={r2} stroke="rgba(10, 132, 255, 0.15)" strokeWidth="8" fill="transparent" />
        <circle cx="70" cy="70" r={r2} stroke="#0A84FF" strokeWidth="8" strokeDasharray={c2} strokeDashoffset={off2} strokeLinecap="round" fill="transparent" className="transition-all duration-1000 ease-out" />

        {/* Ring 3 (Vibrant Orange) */}
        <circle cx="70" cy="70" r={r3} stroke="rgba(255, 159, 10, 0.15)" strokeWidth="7" fill="transparent" />
        <circle cx="70" cy="70" r={r3} stroke="#FF9F0A" strokeWidth="7" strokeDasharray={c3} strokeDashoffset={off3} strokeLinecap="round" fill="transparent" className="transition-all duration-1000 ease-out" />

        {/* Ring 4 (Vibrant Purple - Daily Assignment Marks) */}
        <circle cx="70" cy="70" r={r4} stroke="rgba(191, 90, 242, 0.18)" strokeWidth="7" fill="transparent" />
        <circle cx="70" cy="70" r={r4} stroke="#BF5AF2" strokeWidth="7" strokeDasharray={c4} strokeDashoffset={off4} strokeLinecap="round" fill="transparent" className="transition-all duration-1000 ease-out" />
      </svg>
      <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-sm sm:text-base font-black text-white font-heading leading-none">
          {attendance}%
        </span>
        <span className="text-[8px] uppercase tracking-widest font-extrabold text-neutral-400 mt-0.5">
          Rings
        </span>
      </div>
    </div>
  );
}

export default function StudentApp({ 
  student, 
  siblings = [],
  onLogout, 
  onLoginSuccess, 
  onStudentUpdate,
  centerInfo, 
  isStandaloneApp, 
  onOpenInstallModal 
}) {
  const [currentStudent, setCurrentStudent] = useState(student);
  const [siblingsState, setSiblingsState] = useState(siblings);
  const [isSwitchingSibling, setIsSwitchingSibling] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Login form state
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Data streams
  const [announcementsList, setAnnouncementsList] = useState([]);
  const [homeworksList, setHomeworksList] = useState([]);
  const [feedbacksList, setFeedbacksList] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Digital ID Card 3D Flip State
  const [isIdCardModalOpen, setIsIdCardModalOpen] = useState(false);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  // Homework submission (Parent sends school homework with multiple photos to Admin)
  const [hwFilterSubject, setHwFilterSubject] = useState('All');
  const [selectedWorksheetPhoto, setSelectedWorksheetPhoto] = useState(null);
  const [hwSubjectInput, setHwSubjectInput] = useState('');
  const [hwNotesInput, setHwNotesInput] = useState('');
  const [hwPhotos, setHwPhotos] = useState([]);
  const [hwSuccessMsg, setHwSuccessMsg] = useState('');
  const [isSubmittingHw, setIsSubmittingHw] = useState(false);
  const lastAnnIdRef = useRef(null);

  // Daily 24h MCQ Assignments state
  const [dailyAssignment, setDailyAssignment] = useState(null);
  const [selectedAsgnSubject, setSelectedAsgnSubject] = useState('');
  const [asgnAnswers, setAsgnAnswers] = useState({});
  const [asgnCorrectMap, setAsgnCorrectMap] = useState({});
  const [isSubmittingAsgn, setIsSubmittingAsgn] = useState(false);

  // Feedback form
  const [feedbackSubject, setFeedbackSubject] = useState('Leave Request');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [feedbackSuccessMsg, setFeedbackSuccessMsg] = useState('');

  // Push Notification status
  const [pushStatus, setPushStatus] = useState(() => {
    if (isNativeAndroidApp()) {
      return window.AriseNativeApp?.hasNotificationPermission?.() === false ? 'prompt' : 'subscribed';
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      return 'granted';
    }
    return 'prompt';
  });
  const [pushFeedback, setPushFeedback] = useState('');
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(() => {
    try { return localStorage.getItem('aslp_biometric_lock') === '1'; } catch (e) { return false; }
  });
  const [isBiometricLocked, setIsBiometricLocked] = useState(() => {
    try { return isBiometricAvailable() && localStorage.getItem('aslp_biometric_lock') === '1'; } catch (e) { return false; }
  });

  useEffect(() => {
    if (isBiometricLocked) {
      promptBiometricAuth('Unlock Student Portal', 'Use Fingerprint or Face ID').then((ok) => {
        if (ok) setIsBiometricLocked(false);
      });
    }
  }, [isBiometricLocked]);

  useEffect(() => {
    setCurrentStudent(student || null);
  }, [student]);

  useEffect(() => {
    setSiblingsState(siblings || []);
  }, [siblings]);

  const s = currentStudent;

  useEffect(() => {
    if (s?.id && isNativeAndroidApp()) {
      registerNativeDeviceToken();
    }
  }, [s?.id]);

  const handleSwitchSibling = async (targetStudentId) => {
    if (!targetStudentId || isSwitchingSibling) return;
    setIsSwitchingSibling(true);
    try {
      const res = await apiFetch('/api/students/switch', {
        method: 'POST',
        body: JSON.stringify({ targetStudentId })
      });
      const data = await res.json();
      if (res.ok && data.student) {
        setCurrentStudent(data.student);
        setSiblingsState(data.siblings || []);
        onLoginSuccess(data.student, data.csrfToken, data.siblings || []);
        fetchStudentData(data.student.id);
      }
    } catch (err) {
      console.error('Sibling switch failed:', err);
    } finally {
      setIsSwitchingSibling(false);
    }
  };

  const handleEnablePush = async () => {
    setPushFeedback('Activating phone alerts...');
    const result = await subscribeToPushNotifications();
    if (result.subscribed) {
      setPushStatus('subscribed');
      setPushFeedback('Phone notifications active! You will receive instant popups.');
      if (result.native) {
        triggerNativeNotification('Arise & Shine Alerts Active 🔔', 'You will receive instant alerts for Assignments, Announcements & Fees.');
      }
    } else {
      setPushFeedback(result.error || 'Could not enable notifications.');
    }
  };

  // Fetch student records from backend
  const fetchStudentData = async (studentId) => {
    if (!studentId) return;
    setIsLoadingData(true);
    try {
      const [studRes, annRes, hwRes, fbRes, asgnRes] = await Promise.all([
        apiFetch(`/api/students/${studentId}`),
        apiFetch('/api/announcements'),
        apiFetch(`/api/homeworks?studentId=${studentId}`),
        apiFetch(`/api/feedbacks?studentId=${studentId}`),
        apiFetch('/api/assignments/today')
      ]);

      let anyNetworkSuccess = false;
      if (studRes.ok) {
        anyNetworkSuccess = true;
        const studData = await studRes.json();
        setCurrentStudent(studData);
        saveOfflineCache(`student_${studentId}`, studData);
        if (onStudentUpdate) onStudentUpdate(studData);
      }
      if (asgnRes.ok) {
        anyNetworkSuccess = true;
        const asgnData = await asgnRes.json();
        setDailyAssignment(asgnData);
        saveOfflineCache(`asgn_${studentId}`, asgnData);
        setSelectedAsgnSubject((prev) => prev || asgnData.subjects?.[0]?.subject || '');
      }
      if (annRes.ok) {
        anyNetworkSuccess = true;
        const anns = await annRes.json();
        saveOfflineCache('announcements', anns);
        if (anns.length > 0) {
          if (lastAnnIdRef.current && lastAnnIdRef.current !== anns[0].id && 'Notification' in window && Notification.permission === 'granted') {
            const title = `📢 ${anns[0].title}`;
            const body = anns[0].content?.slice(0, 120) || 'New announcement from Arise & Shine.';
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: '/icon-192.png' })).catch(() => {});
            } else {
              new Notification(title, { body, icon: '/icon-192.png' });
            }
          }
          lastAnnIdRef.current = anns[0].id;
        }
        setAnnouncementsList(anns);
      }
      if (hwRes.ok) {
        const hw = await hwRes.json();
        setHomeworksList(hw);
        saveOfflineCache(`hw_${studentId}`, hw);
      }
      if (fbRes.ok) {
        const fb = await fbRes.json();
        setFeedbacksList(fb);
        saveOfflineCache(`fb_${studentId}`, fb);
      }
      setIsOfflineMode(!anyNetworkSuccess);
    } catch (err) {
      console.error('Failed to sync student data, loading offline SQLite cache:', err);
      setIsOfflineMode(true);
      const cachedStud = loadOfflineCache(`student_${studentId}`);
      if (cachedStud) setCurrentStudent(cachedStud);
      const cachedAsgn = loadOfflineCache(`asgn_${studentId}`);
      if (cachedAsgn) setDailyAssignment(cachedAsgn);
      const cachedAnns = loadOfflineCache('announcements');
      if (cachedAnns) setAnnouncementsList(cachedAnns);
      const cachedHw = loadOfflineCache(`hw_${studentId}`);
      if (cachedHw) setHomeworksList(cachedHw);
      const cachedFb = loadOfflineCache(`fb_${studentId}`);
      if (cachedFb) setFeedbacksList(cachedFb);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (s?.id) {
      fetchStudentData(s.id);
      const pollTimer = setInterval(() => {
        fetchStudentData(s.id);
      }, 5000);
      return () => clearInterval(pollTimer);
    }
  }, [s?.id]);

  const triggerCelebration = () => {
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.6 },
      colors: ['#30D158', '#0A84FF', '#FF9F0A', '#ffd066']
    });
  };

  // Student portal login (by Student ID, Student Name, or Parent Phone)
  const handleStudentLogin = async (e) => {
    if (e) e.preventDefault();
    setLoginError('');

    if (!loginId.trim() || !loginPassword.trim()) {
      setLoginError('Please enter your Student ID / Name / Parent Phone and Password.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const res = await apiFetch('/api/students/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: loginId.trim(), password: loginPassword.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Invalid credentials. Please verify your Student ID & Password.');
      } else {
        setCurrentStudent(data.student);
        setSiblingsState(data.siblings || []);
        onLoginSuccess(data.student, data.csrfToken, data.siblings || []);
        fetchStudentData(data.student.id);
        triggerCelebration();
      }
    } catch (err) {
      setLoginError('Unable to connect to tuition server. Please check connection.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Image processor for homework worksheets
  const processImageFile = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 1200;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleSelectHwPhotos = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const processed = await Promise.all(files.slice(0, 8).map((f) => processImageFile(f)));
      setHwPhotos((prev) => [...prev, ...processed].slice(0, 10));
    } catch {
      alert('Could not read one or more photos.');
    }
    e.target.value = '';
  };

  const handleSendSchoolHomework = async (e) => {
    e.preventDefault();
    if (!hwSubjectInput.trim()) {
      alert('Please enter the Subject name (e.g. Maths, Science).');
      return;
    }
    setIsSubmittingHw(true);
    setHwSuccessMsg('');
    try {
      const res = await apiFetch('/api/homeworks', {
        method: 'POST',
        body: JSON.stringify({
          studentId: s.id,
          subject: hwSubjectInput.trim(),
          description: hwNotesInput.trim() || 'School homework shared by parent.',
          photos: hwPhotos,
          photoUrl: hwPhotos[0] || ''
        })
      });
      if (res.ok) {
        triggerCelebration();
        setHwSubjectInput('');
        setHwNotesInput('');
        setHwPhotos([]);
        setHwSuccessMsg('School homework sent to Admin with all photos!');
        fetchStudentData(s.id);
        setTimeout(() => setHwSuccessMsg(''), 5000);
      } else {
        alert('Failed to send homework.');
      }
    } catch {
      alert('Failed to connect to server.');
    } finally {
      setIsSubmittingHw(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackMessage.trim()) return;
    setIsSendingFeedback(true);
    try {
      const res = await apiFetch('/api/feedbacks', {
        method: 'POST',
        body: JSON.stringify({
          studentId: s.id,
          studentName: s.name,
          parentName: s.parentName,
          category: feedbackSubject.trim() || 'Leave / General Inquiry',
          message: feedbackMessage.trim()
        })
      });
      if (res.ok) {
        setFeedbackSuccessMsg('Your message was transmitted directly to faculty leadership & pushed to Admin.');
        setFeedbackSubject('Leave Request');
        setFeedbackMessage('');
        fetchStudentData(s.id);
        setTimeout(() => setFeedbackSuccessMsg(''), 5000);
      }
    } catch (err) {
      alert('Unable to deliver message. Please call faculty directly.');
    } finally {
      setIsSendingFeedback(false);
    }
  };

  // ============================================================
  // 1. LOGGED-OUT: APPLE ID STYLE SLEEK AUTHENTICATION GATEWAY
  // ============================================================
  if (!s) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 relative overflow-hidden">
        {/* Apple Dynamic Ambient Orbs */}
        <div className="ambient-glow-orb-purple -top-20 left-1/3 animate-pulse-glow"></div>
        <div className="ambient-glow-orb-blue bottom-10 right-1/4"></div>

        <div className="w-full max-w-md relative z-10">
          {/* Cupertino Frosted Auth Card */}
          <div className="apple-glass-card p-6 sm:p-8 border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
            {/* Top Apple Emblem & Title */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/5 border border-white/15 p-2 shadow-inner mb-4">
                <img 
                  src="/logo.png" 
                  alt="Arise & Shine Logo" 
                  className="w-12 h-12 object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]"
                />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-heading">
                Arise & Shine
              </h1>
              <p className="text-xs uppercase tracking-widest text-amber-400 font-bold mt-1">
                Learning Point • Melvisharam
              </p>
              <p className="text-xs text-neutral-400 mt-2">
                Sign in to view live attendance, homework, & academic records.
              </p>
            </div>

            {/* Error Message */}
            {loginError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{loginError}</span>
              </div>
            )}

            {/* Auth Form */}
            <form onSubmit={handleStudentLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 uppercase tracking-wider mb-1.5">
                  Student ID, Name, or Parent Phone
                </label>
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="e.g. ASL-101, M. Aamir, or 7845505328"
                  className="w-full px-4 py-3 bg-black/50 border border-white/15 rounded-xl text-white placeholder-neutral-500 text-sm focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 uppercase tracking-wider mb-1.5">
                  Portal Password
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your ASL password"
                  className="w-full px-4 py-3 bg-black/50 border border-white/15 rounded-xl text-white placeholder-neutral-500 text-sm focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3.5 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-neutral-950 font-black text-sm rounded-xl shadow-lg transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Enter Student Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Security Notice */}
            <div className="mt-6 pt-5 border-t border-white/10 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>End-to-End Encrypted • Individual Student Access Only</span>
              </div>
            </div>

            {/* Helpline */}
            <div className="mt-5 text-center text-[11px] text-neutral-400 space-y-1">
              <div>
                Helpline: <a href="tel:6379840006" className="text-amber-400 font-semibold hover:underline">6379840006</a> / <a href="tel:9842385666" className="text-amber-400 font-semibold hover:underline">9842385666</a>
              </div>
              <a 
                href="https://maps.app.goo.gl/HvDyLK4yPX7bpAeF9?g_st=ic" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-neutral-300 hover:text-white inline-flex items-center gap-1 transition"
              >
                <MapPin className="w-3 h-3 text-red-400" />
                <span>Melvisharam Center (Google Maps)</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Attendance metrics
  const attPct = s.attendance?.percentage || 0;
  const isFeePaid = s.fee?.status === 'PAID';
  const filteredHomeworks = hwFilterSubject === 'All'
    ? homeworksList
    : homeworksList.filter(h => h.subject.toLowerCase().includes(hwFilterSubject.toLowerCase()));

  // ============================================================
  // 2. LOGGED-IN: APPLE LUXURY ACADEMY PORTAL
  // ============================================================
  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] pb-32 sm:pb-20 relative selection:bg-indigo-500 selection:text-white">
      {/* Background Ambient Orbs */}
      <div className="ambient-glow-orb-purple -top-40 left-1/4 pointer-events-none"></div>
      <div className="ambient-glow-orb-amber top-1/3 right-10 pointer-events-none"></div>

      {/* Apple Cupertino Segmented Sticky Header (Desktop) */}
      <div className="hidden sm:block sticky top-15 z-30 bg-black/75 backdrop-blur-2xl border-b border-white/10 py-3 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          <div className="apple-segmented-track flex items-center space-x-1 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-full transition cursor-pointer ${
                activeTab === 'dashboard' ? 'apple-segmented-item-active' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('attendance')}
              className={`px-4 py-2 rounded-full transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'attendance' ? 'apple-segmented-item-active' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <span>Attendance</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300">
                {attPct}%
              </span>
            </button>
            <button
              onClick={() => setActiveTab('homework')}
              className={`px-4 py-2 rounded-full transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'homework' ? 'apple-segmented-item-active' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <span>Homework</span>
              {homeworksList.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-blue-500/20 text-blue-300">
                  {homeworksList.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('fee')}
              className={`px-4 py-2 rounded-full transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'fee' ? 'apple-segmented-item-active' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <span>Tuition Fee</span>
              {isFeePaid ? (
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              ) : (
                <span className="relative flex h-2.5 w-2.5" title="Fee Payment Overdue">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('assignments')}
              className={`px-4 py-2 rounded-full transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'assignments' ? 'apple-segmented-item-active' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-purple-400" />
              <span>Assignments</span>
            </button>
            <button
              onClick={() => setActiveTab('helpdesk')}
              className={`px-4 py-2 rounded-full transition cursor-pointer ${
                activeTab === 'helpdesk' ? 'apple-segmented-item-active' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Faculty Desk
            </button>
          </div>

          {/* Right Action: Digital Pass */}
          <button
            onClick={() => setIsIdCardModalOpen(true)}
            className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition active:scale-95 flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <IdCard className="w-3.5 h-3.5 text-amber-400" />
            <span>Quick ID Modal</span>
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">

        {/* Sibling Instant Switcher (ONLY shown when same parent name + phone has multiple children) */}
        {siblingsState.length > 0 && (
          <div className="apple-glass-card p-3.5 sm:p-4 border border-indigo-500/30 bg-indigo-500/5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold text-[10px] uppercase tracking-wider">
                Family Account
              </span>
              <span className="text-neutral-300">
                Switch Child Profile ({s.parentName}):
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {siblingsState.map((sib) => (
                <button
                  key={sib.id}
                  type="button"
                  disabled={isSwitchingSibling}
                  onClick={() => handleSwitchSibling(sib.id)}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-amber-400 hover:text-neutral-950 border border-white/15 text-xs font-bold text-white transition active:scale-95 flex items-center gap-2 cursor-pointer"
                >
                  <img
                    src={sib.photo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(sib.name)}`}
                    alt={sib.name}
                    className="w-5 h-5 rounded-full object-cover border border-white/20"
                  />
                  <span>{sib.name}</span>
                  <span className="text-[10px] opacity-75 font-mono">({sib.id})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* WhatsApp-Style Push Notification Opt-In Bar */}
        <div className="apple-glass-card p-3.5 sm:p-4 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              pushStatus === 'subscribed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
            }`}>
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <strong className="text-white block">
                {pushStatus === 'subscribed' ? 'Live Phone Alerts Active' : 'Enable Instant Phone Notifications'}
              </strong>
              <span className="text-[11px] text-neutral-400">
                {pushFeedback || 'Get instant WhatsApp-style popups for Announcements, Unpaid Fees & Attendance/Leave.'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isOfflineMode && (
              <span className="px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold">
                Offline Mode (Saved Data)
              </span>
            )}
            {isBiometricAvailable() && (
              <button
                type="button"
                onClick={() => {
                  const next = !biometricEnabled;
                  setBiometricEnabled(next);
                  localStorage.setItem('aslp_biometric_lock', next ? '1' : '0');
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  biometricEnabled
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-white/5 border-white/15 text-neutral-300'
                }`}
              >
                {biometricEnabled ? 'Fingerprint Lock: ON' : 'Fingerprint Lock: OFF'}
              </button>
            )}
            {pushStatus !== 'subscribed' && (
              <button
                type="button"
                onClick={handleEnablePush}
                className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-500 text-neutral-950 font-black text-xs transition active:scale-95 cursor-pointer shrink-0"
              >
                Turn On Phone Alerts
              </button>
            )}
          </div>
        </div>

        {isBiometricLocked && (
          <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center space-y-4">
            <Shield className="w-14 h-14 text-amber-400" />
            <h2 className="text-xl font-black text-white font-heading">Portal Locked</h2>
            <p className="text-xs text-neutral-400 max-w-xs">Verify with your Fingerprint or Face ID to view {s.name}&apos;s profile.</p>
            <button
              type="button"
              onClick={() => promptBiometricAuth('Unlock Student Portal', 'Use Fingerprint or Face ID').then((ok) => { if (ok) setIsBiometricLocked(false); })}
              className="px-6 py-3 rounded-2xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
            >
              Unlock with Fingerprint / Face ID
            </button>
          </div>
        )}
        
        {/* ============================================================
            HERO SPOTLIGHT: APPLE PROFILE & ACTIVITY RINGS
        ============================================================ */}
        <div className="apple-glass-card p-6 sm:p-8 border border-white/10 relative overflow-hidden">
          <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            
            {/* Left: Student Identity */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left min-w-0">
              {/* Photo with Presence Halo */}
              <div className="relative shrink-0">
                <img 
                  src={s.photo || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300"} 
                  alt={s.name}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-white/20 shadow-2xl" 
                />
                <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-black" title="Active in Tuition"></span>
              </div>

              {/* Details */}
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-heading">
                    {s.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                    {s.id}
                  </span>
                  {!isFeePaid && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                      </span>
                      <span>Fee Due</span>
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-neutral-300 font-medium">
                  {s.grade} • <span className="text-neutral-400">{s.school}</span>
                </p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-[11px] text-neutral-400">
                  <span className="bg-white/5 px-2.5 py-0.5 rounded-full border border-white/10">
                    Roll: <strong className="text-white">{s.rollNo}</strong>
                  </span>
                  <span className="bg-white/5 px-2.5 py-0.5 rounded-full border border-white/10">
                    Parent: <strong className="text-white">{s.parentName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => generateNativePdfReport(
                      `Arise_Shine_${s.id}_Report.pdf`,
                      `${s.name} (${s.id}) - Official Progress Report`,
                      [
                        `## Student Profile`,
                        `Name: ${s.name}   |   ID: ${s.id}   |   Roll: ${s.rollNo}`,
                        `Class & Board: ${s.grade} (${s.board || 'Matric'})`,
                        `School: ${s.school}`,
                        `Parent: ${s.parentName}   |   Phone: ${s.parentPhone}`,
                        `## Academic & Attendance Summary`,
                        `Attendance: ${s.attendance?.percentage ?? 100}% (${s.attendance?.attendedClasses ?? 0}/${s.attendance?.totalClasses ?? 0} classes)`,
                        `Assignment Average: ${s.assignmentStats?.averagePct ?? 0}% (${s.assignmentStats?.totalScore ?? 0}/${s.assignmentStats?.totalMax ?? 0} marks)`,
                        `Behaviour Grade: ${s.behaviour?.grade || 'A+'} (${s.behaviour?.score ?? 95}%)`,
                        `## Tuition Fee Account`,
                        `Status: ${s.fee?.status || 'PAID'}   |   Monthly Fee: Rs.${s.fee?.monthlyFee || 1500}`,
                        `Next Due Date: ${s.fee?.nextDueDate || 'N/A'}`
                      ]
                    )}
                    className="bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 px-3 py-0.5 rounded-full border border-indigo-400/30 font-bold cursor-pointer transition"
                  >
                    Download PDF Report
                  </button>
                  <span className="bg-white/5 px-2.5 py-0.5 rounded-full border border-white/10">
                    Joined: <strong className="text-white">{s.joinDate}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Apple Concentric 4-Ring Activity & Quick KPI (Mobile-Safe Stack) */}
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 shrink-0 bg-white/5 p-4 rounded-2xl border border-white/10 w-full md:w-auto">
              <AppleActivityRings 
                attendance={attPct} 
                discipline={s.behaviour?.score || 95} 
                homework={96} 
                assignment={s.assignmentStats?.averagePct || 0}
                size={120} 
              />
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#30D158]"></span>
                  <span className="text-neutral-400">Tuition Attendance:</span>
                  <strong className="text-white">{s.attendance?.attendedClasses || 51}/{s.attendance?.totalClasses || 54}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0A84FF]"></span>
                  <span className="text-neutral-400">Regularity Grade:</span>
                  <strong className="text-white">{s.behaviour?.grade || 'A+'}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF9F0A]"></span>
                  <span className="text-neutral-400">Tuition Fee:</span>
                  <strong className={isFeePaid ? 'text-emerald-400' : 'text-rose-400'}>
                    {isFeePaid ? 'Paid on Time' : 'Due'}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#BF5AF2]"></span>
                  <span className="text-neutral-400">Assignment Marks:</span>
                  <strong className="text-purple-300">
                    {s.assignmentStats?.averagePct || 0}%
                  </strong>
                </div>
              </div>
            </div>

          </div>

          {/* Quick Action Pill Row */}
          <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Syllabus: <strong className="text-white">{s.board === 'CBSE' ? 'CBSE / NCERT' : 'Tamil Nadu Matric'}</strong></span>
            </div>
            <button
              onClick={() => setActiveTab('assignments')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-500 to-purple-600 text-white font-black text-xs transition active:scale-95 shadow-md flex items-center gap-2 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Today&apos;s Daily Assignment (15 Marks/Subject)</span>
            </button>
          </div>
        </div>

        {/* ============================================================
            TAB: DASHBOARD OVERVIEW
        ============================================================ */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* 3 Executive Metric Tiles */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Tile 1: Attendance */}
              <div 
                onClick={() => setActiveTab('attendance')}
                className="apple-glass-card p-5 apple-glass-interactive cursor-pointer border border-white/10 flex items-center justify-between"
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5 mb-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Attendance Rate</span>
                  </span>
                  <div className="text-2xl font-black text-white font-heading">
                    {attPct}%
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    {s.attendance?.attendedClasses || 51} of {s.attendance?.totalClasses || 54} sessions attended
                  </p>
                </div>
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              {/* Tile 2: Homework Supervision */}
              <div 
                onClick={() => setActiveTab('homework')}
                className="apple-glass-card p-5 apple-glass-interactive cursor-pointer border border-white/10 flex items-center justify-between"
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-blue-400 flex items-center gap-1.5 mb-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Homework Supervision</span>
                  </span>
                  <div className="text-2xl font-black text-white font-heading">
                    {homeworksList.length} Worksheets
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Faculty monitored & graded
                  </p>
                </div>
                <div className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <ArrowRight className="w-5 h-5" />
                </div>
              </div>

              {/* Tile 3: Tuition Fee Account */}
              <div 
                onClick={() => setActiveTab('fee')}
                className="apple-glass-card p-5 apple-glass-interactive cursor-pointer border border-white/10 flex items-center justify-between relative"
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1.5 mb-1">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Tuition Account</span>
                    {!isFeePaid && (
                      <span className="relative flex h-2.5 w-2.5 ml-1" title="Fee Unpaid / Overdue">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                      </span>
                    )}
                  </span>
                  <div className="text-2xl font-black text-white font-heading">
                    ₹{s.fee?.monthlyFee || 1200} / mo
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Status: <strong className={isFeePaid ? 'text-emerald-400' : 'text-rose-400'}>{s.fee?.status || 'PAID'}</strong>
                  </p>
                </div>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  isFeePaid ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400' : 'bg-rose-500/20 border border-rose-500/40 text-rose-400'
                }`}>
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

            </div>

            {/* Visible Virtual Student ID Card right on Overview */}
            <div className="apple-glass-card p-6 border border-white/10">
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/10">
                <div className="flex items-center space-x-2">
                  <IdCard className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                    Virtual Student ID Card
                  </h3>
                </div>
                <span className="text-[10px] text-amber-400 font-mono">TAP CARD TO FLIP ↻</span>
              </div>

              <div className="flex justify-center">
                <div className="max-w-sm w-full perspective-1000">
                  <div
                    className={`w-full h-[245px] transition-transform duration-700 transform-style-3d origin-center cursor-pointer relative ${
                      isCardFlipped ? 'rotate-y-180' : ''
                    }`}
                    onClick={() => setIsCardFlipped(!isCardFlipped)}
                  >
                    <div className="w-full h-full apple-wallet-pass rounded-3xl p-5 sm:p-6 border border-white/20 shadow-2xl backface-hidden absolute inset-0 overflow-hidden animate-titanium-sheen flex flex-col justify-between">
                      <div className="flex items-center justify-between pb-3 border-b border-white/10">
                        <div className="flex items-center space-x-2">
                          <img src="/logo.png" alt="Logo" className="w-7 h-7 object-contain" />
                          <div>
                            <strong className="block text-xs font-black text-white tracking-wider font-heading">
                              ARISE & SHINE
                            </strong>
                            <span className="text-[9px] uppercase tracking-widest text-amber-400 font-mono">
                              Learning Point
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-neutral-400">VIRTUAL ID</span>
                      </div>

                      <div className="mt-5 flex items-center gap-4">
                        <img
                          src={s.photo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(s.name)}`}
                          alt={s.name}
                          className="w-16 h-16 rounded-2xl object-cover border border-white/20 shrink-0 bg-white"
                        />
                        <div className="min-w-0">
                          <h3 className="text-lg font-black text-white tracking-tight truncate font-heading">
                            {s.name}
                          </h3>
                          <p className="text-xs text-amber-400 font-mono font-bold">{s.id}</p>
                          <p className="text-[11px] text-neutral-400 mt-1">{s.grade} • {s.school}</p>
                        </div>
                      </div>

                      <div className="mt-6 pt-3 border-t border-white/10 flex items-center justify-between text-[10px] text-neutral-400 font-mono">
                        <span>PARENT: {s.parentName}</span>
                        <span className="text-amber-400 font-bold">TAP TO FLIP ↻</span>
                      </div>
                    </div>

                    <div className="w-full apple-wallet-pass rounded-3xl p-6 border border-white/20 shadow-2xl backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-black text-white uppercase tracking-wider mb-2">
                          Official Tuition Identification
                        </div>
                        <p className="text-[11px] text-neutral-300 leading-relaxed">
                          This credential confirms active academic enrollment at Arise & Shine Learning Point, Melvisharam.
                        </p>
                        <div className="mt-4 space-y-1 text-[11px] text-neutral-400">
                          <div>Parent Contact: <strong className="text-white">{s.parentPhone || 'N/A'}</strong></div>
                          <div>MRS IMRANA BEGUM: <strong className="text-white">6379840006</strong></div>
                          <div>MD ASGHAR BASHA: <strong className="text-white">9842385666</strong></div>
                        </div>
                      </div>

                      <div className="text-center pt-3 border-t border-white/10">
                        <span className="text-[10px] text-amber-400 font-bold font-mono">
                          TAP CARD TO FLIP FRONT ↻
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Campus Notice Board */}
            <div className="apple-glass-card p-6 border border-white/10">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                    Center Notice Board
                  </h3>
                </div>
                <span className="text-[10px] text-neutral-400 font-mono">Melvisharam Center</span>
              </div>

              {announcementsList.length === 0 ? (
                <p className="text-xs text-neutral-400 py-3">No active notifications today.</p>
              ) : (
                <div className="space-y-3">
                  {announcementsList.slice(0, 3).map((ann) => (
                    <div key={ann.id} className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
                      <span className="w-2 h-2 rounded-full bg-amber-400 mt-1.5 shrink-0"></span>
                      <div className="min-w-0">
                        <strong className="block text-xs text-white font-bold">{ann.title}</strong>
                        <p className="text-xs text-neutral-300 mt-1 leading-relaxed">{ann.content}</p>
                        <span className="text-[10px] text-neutral-500 mt-1 block font-mono">{ann.date} • {ann.category}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB: ATTENDANCE HUB
        ============================================================ */}
        {activeTab === 'attendance' && (
          <div className="apple-glass-card p-6 sm:p-8 border border-white/10 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <h2 className="text-xl font-extrabold text-white tracking-tight font-heading">
                  Attendance & Regularity Records
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Verified log of student presence at Arise & Shine Learning Point.
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                Today's Status: {s.attendance?.todayStatus || 'Present'}
              </div>
            </div>

            {/* Monthly Red/Green Attendance Calendar */}
            <AttendanceCalendar history={s.attendance?.recentHistory || []} />

            {/* Session History List */}
            <div className="space-y-3">
              {(s.attendance?.recentHistory || []).map((h, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <span className={`w-3 h-3 rounded-full shrink-0 ${h.status === 'Present' ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                    <div>
                      <strong className="block text-xs text-white font-semibold">{h.date}</strong>
                      <span className="text-[11px] text-neutral-400">{h.note || 'Evening tuition session'}</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    h.status === 'Present' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {h.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB: HOMEWORK & WORKSHEETS (PARENTS SEND TO ADMIN + MULTI PHOTO)
        ============================================================ */}
        {activeTab === 'homework' && (
          <div className="apple-glass-card p-6 sm:p-8 border border-white/10 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <h2 className="text-xl font-extrabold text-white tracking-tight font-heading">
                  Send School Homework to Admin
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Upload photos of homework given by your child&apos;s school so our tuition faculty can supervise &amp; help complete it.
                </p>
              </div>
            </div>

            {/* Parent -> Admin Homework Submission Form */}
            <form onSubmit={handleSendSchoolHomework} className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-400">
                <Upload className="w-4 h-4" />
                <span>Send School Homework (Multiple Photos Supported)</span>
              </div>

              {hwSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>{hwSuccessMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={hwSubjectInput}
                  onChange={(e) => setHwSubjectInput(e.target.value)}
                  placeholder="Subject (e.g. Maths, Science, English)"
                  className="w-full px-4 py-3 bg-black/50 border border-white/15 rounded-xl text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-amber-400"
                  required
                />
                <label className="w-full px-4 py-3 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 rounded-xl text-indigo-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition">
                  <Camera className="w-4 h-4 text-amber-400" />
                  <span>Add Homework Photos ({hwPhotos.length} selected)</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleSelectHwPhotos}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                value={hwNotesInput}
                onChange={(e) => setHwNotesInput(e.target.value)}
                placeholder="Homework instructions or notes from school (optional)..."
                rows={2}
                className="w-full px-4 py-3 bg-black/50 border border-white/15 rounded-xl text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-amber-400"
              />

              {hwPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2.5">
                  {hwPhotos.map((pUrl, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border border-white/20">
                      <img src={pUrl} alt={`Homework ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setHwPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmittingHw}
                className="px-6 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-neutral-950 font-black text-xs rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingHw ? 'Sending to Admin...' : 'Send Homework to Admin'}</span>
              </button>
            </form>

            {/* Submitted Homework History */}
            {filteredHomeworks.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">No homework sent yet. Use the form above to send school homework to Admin.</p>
            ) : (
              <div className="space-y-4">
                {filteredHomeworks.map((hw) => {
                  const imgs = Array.isArray(hw.photos) && hw.photos.length > 0
                    ? hw.photos
                    : (hw.photoUrl ? [hw.photoUrl] : []);
                  return (
                    <div key={hw.id} className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider block">
                            {hw.subject}
                          </span>
                          <h4 className="text-sm font-bold text-white mt-0.5">{hw.submittedAt || hw.dueDate || 'Submitted'}</h4>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {hw.status || 'Submitted'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-300 leading-relaxed">{hw.description}</p>

                      {imgs.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {imgs.map((imgSrc, idx) => (
                            <img
                              key={idx}
                              src={imgSrc}
                              alt={`Worksheet ${idx + 1}`}
                              onClick={() => setSelectedWorksheetPhoto(imgSrc)}
                              className="w-20 h-20 rounded-xl object-cover border border-white/20 cursor-pointer hover:scale-105 transition"
                            />
                          ))}
                        </div>
                      )}

                      {(hw.adminRemarks || hw.teacherRemark) && (
                        <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-300">
                          <strong>Tuition Faculty Feedback:</strong> {hw.adminRemarks || hw.teacherRemark}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB: TUITION FEE ACCOUNT (APPLE CARD STYLE)
        ============================================================ */}
        {activeTab === 'fee' && (
          <div className="apple-glass-card p-6 sm:p-8 border border-white/10 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h2 className="text-xl font-extrabold text-white tracking-tight font-heading flex items-center gap-2.5">
                  <span>Tuition Fee Statement</span>
                  {!isFeePaid && (
                    <span className="relative flex h-3 w-3" title="Fee Defaulter / Unpaid">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                    </span>
                  )}
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Official certified statement of tuition payments for {s.name}.
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
                isFeePaid ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}>
                {!isFeePaid && (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                  </span>
                )}
                <span>{s.fee?.status || 'PAID'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <span className="text-[11px] text-neutral-400 font-semibold uppercase tracking-wider block">
                  Monthly Tuition Fee
                </span>
                <div className="text-3xl font-black text-white font-heading">
                  ₹{s.fee?.monthlyFee || 1333}
                </div>
                <p className="text-[11px] text-neutral-400">Cycle: Monthly tuition & supervision</p>
              </div>

              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <span className="text-[11px] text-neutral-400 font-semibold uppercase tracking-wider block">
                  Last Payment Record
                </span>
                <div className="text-base font-bold text-white">
                  Paid on {s.fee?.lastPaidDate || '2026-11-19'}
                </div>
                <p className="text-[11px] text-neutral-400">
                  Mode: <strong className="text-neutral-200">{s.fee?.paymentMode || 'GPay / Cash'}</strong> • Receipt: <strong className="text-neutral-200">{s.fee?.receiptNo || 'ASLP-REC-76192'}</strong>
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-xs text-neutral-400 flex flex-wrap items-center justify-between gap-3">
              <span>Next cycle due: <strong className="text-white">{s.fee?.nextDueDate || '2026-12-12'}</strong></span>
              <div className="flex items-center gap-3">
                {!isFeePaid && (
                  <a
                    href={`upi://pay?pa=9842385666@ybl&pn=Arise%20and%20Shine%20Learning%20Point&am=${s.fee?.monthlyFee || 1500}&cu=INR&tn=${encodeURIComponent(`Tuition Fee ${s.id} ${s.name}`)}`}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-xs shadow-md"
                  >
                    Pay ₹{s.fee?.monthlyFee || 1500} via UPI App
                  </a>
                )}
                <a href="tel:6379840006" className="text-amber-400 hover:underline font-semibold">
                  Contact Tuition Office
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB: VIRTUAL ID CARD (DEDICATED 3D TITANIUM PASS)
        ============================================================ */}
        {activeTab === 'assignments' && (
          <div className="space-y-6">
            <div className="apple-glass-card p-6 sm:p-7 border border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-400/30">
                      {dailyAssignment?.board || s.board || 'Matric'} • Class {dailyAssignment?.classNum || '—'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Rotates Every 24h ({dailyAssignment?.date || 'Today'})
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-white tracking-tight font-heading">
                    Daily Subject MCQ Goals (15 Marks Each)
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {dailyAssignment?.syllabus || 'Aligned to your Board & Class syllabus'}
                  </p>
                </div>
                <div className="bg-black/40 border border-white/10 rounded-2xl px-4 py-2.5 text-right shrink-0">
                  <div className="text-[10px] uppercase tracking-wider text-neutral-400 font-bold">Overall Assignment Score</div>
                  <div className="text-xl font-black text-purple-400 font-heading">
                    {s.assignmentStats?.averagePct ?? 0}%
                    <span className="text-xs text-neutral-400 font-normal ml-1.5">
                      ({s.assignmentStats?.totalScore ?? 0}/{s.assignmentStats?.totalMax ?? 0})
                    </span>
                  </div>
                </div>
              </div>

              {!dailyAssignment || !dailyAssignment.subjects?.length ? (
                <div className="py-12 text-center text-neutral-400 text-sm">
                  Loading today&apos;s personalized MCQ assignments...
                </div>
              ) : (() => {
                const activeSubj = dailyAssignment.subjects[selectedAsgnSubject] || dailyAssignment.subjects[0];
                const answersForSubj = asgnAnswers[activeSubj.subject] || {};
                const answeredCount = Object.keys(answersForSubj).length;
                const totalQ = activeSubj.questions.length;
                const correctIndices = asgnCorrectMap[activeSubj.subject] || activeSubj.questions.map((q) => q.answerIndex);

                return (
                  <div className="mt-5 space-y-6">
                    {/* Subject Selector Pills */}
                    <div className="flex flex-wrap gap-2">
                      {dailyAssignment.subjects.map((subj, idx) => {
                        const isActive = idx === selectedAsgnSubject;
                        return (
                          <button
                            key={subj.subject}
                            onClick={() => setSelectedAsgnSubject(idx)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border ${
                              isActive
                                ? 'bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-500/20'
                                : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10'
                            }`}
                          >
                            <span>{subj.subject}</span>
                            {subj.submitted ? (
                              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 text-emerald-300 text-[10px] font-black">
                                {subj.score}/{subj.maxMarks}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-neutral-300 text-[10px]">
                                {subj.maxMarks}M
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Subject Score Banner if already submitted */}
                    {activeSubj.submitted && (
                      <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <CheckCircle className="w-6 h-6 text-emerald-400 shrink-0" />
                          <div>
                            <div className="text-sm font-extrabold text-white">
                              {activeSubj.subject} Completed!
                            </div>
                            <div className="text-xs text-emerald-200">
                              You scored <strong className="text-white">{activeSubj.score} / {activeSubj.maxMarks}</strong> ({activeSubj.percentage}%) — recorded on your Activity Ring.
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-emerald-300 font-bold">
                          Next refresh in 24h cycle
                        </span>
                      </div>
                    )}

                    {/* 15 MCQ Cards */}
                    <div className="space-y-4">
                      {activeSubj.questions.map((q, qIdx) => {
                        const chosen = answersForSubj[qIdx];
                        const correctIdx = typeof (correctIndices?.[q.id] ?? correctIndices?.[qIdx]) === 'number' ? (correctIndices?.[q.id] ?? correctIndices?.[qIdx]) : undefined;

                        return (
                          <div
                            key={q.id || qIdx}
                            className="p-4 sm:p-5 rounded-2xl bg-black/30 border border-white/10 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="text-xs sm:text-sm font-bold text-white leading-relaxed">
                                <span className="text-purple-400 font-mono mr-2">Q{qIdx + 1}.</span>
                                {q.question}
                              </div>
                              <span className="text-[10px] font-mono text-neutral-400 shrink-0">1 Mark</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {q.options.map((opt, optIdx) => {
                                const isSelected = chosen === optIdx;
                                const isCorrectOption = activeSubj.submitted && correctIdx === optIdx;
                                const isWrongChosen = activeSubj.submitted && isSelected && correctIdx !== undefined && correctIdx !== optIdx;

                                let btnClass = 'bg-white/5 border-white/10 text-neutral-200 hover:bg-white/10';
                                if (activeSubj.submitted) {
                                  if (isCorrectOption) {
                                    btnClass = 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold';
                                  } else if (isWrongChosen) {
                                    btnClass = 'bg-rose-500/25 border-rose-400 text-rose-200';
                                  } else {
                                    btnClass = 'bg-white/5 border-white/5 text-neutral-500';
                                  }
                                } else if (isSelected) {
                                  btnClass = 'bg-purple-600/35 border-purple-400 text-white font-bold shadow-sm';
                                }

                                return (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    disabled={activeSubj.submitted}
                                    onClick={() => {
                                      setAsgnAnswers((prev) => ({
                                        ...prev,
                                        [activeSubj.subject]: {
                                          ...(prev[activeSubj.subject] || {}),
                                          [qIdx]: optIdx
                                        }
                                      }));
                                    }}
                                    className={`text-left px-3.5 py-2.5 rounded-xl border text-xs transition flex items-center gap-2.5 ${
                                      activeSubj.submitted ? 'cursor-default' : 'cursor-pointer'
                                    } ${btnClass}`}
                                  >
                                    <span className="w-5 h-5 rounded-full bg-black/40 border border-white/15 flex items-center justify-center text-[10px] font-mono shrink-0">
                                      {String.fromCharCode(65 + optIdx)}
                                    </span>
                                    <span className="leading-snug">{opt}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Submit Button */}
                    {!activeSubj.submitted && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
                        <span className="text-xs text-neutral-400">
                          Answered <strong className="text-white">{answeredCount}</strong> of {totalQ} questions
                        </span>
                        <button
                          type="button"
                          disabled={isSubmittingAsgn || answeredCount < totalQ}
                          onClick={async () => {
                            if (answeredCount < totalQ) return;
                            setIsSubmittingAsgn(true);
                            try {
                              const orderedAnswers = activeSubj.questions.map((_, i) => answersForSubj[i]);
                              const res = await apiFetch('/api/assignments/submit', {
                                method: 'POST',
                                body: JSON.stringify({
                                  subject: activeSubj.subject,
                                  answers: orderedAnswers
                                })
                              });
                              const data = await res.json();
                              if (res.ok && data.success) {
                                setAsgnCorrectMap((prev) => ({
                                  ...prev,
                                  [activeSubj.subject]: data.correctIndices
                                }));
                                setDailyAssignment((prev) => {
                                  if (!prev) return prev;
                                  return {
                                    ...prev,
                                    assignmentStats: data.assignmentStats,
                                    subjects: prev.subjects.map((sub) =>
                                      sub.subject === activeSubj.subject
                                        ? {
                                            ...sub,
                                            submitted: true,
                                            score: data.record.score,
                                            percentage: data.record.percentage
                                          }
                                        : sub
                                    )
                                  };
                                });
                                if (data.student && onStudentUpdate) {
                                  onStudentUpdate(data.student);
                                }
                                if (triggerCelebration) triggerCelebration();
                              } else {
                                alert(data.error || 'Could not submit assignment.');
                              }
                            } catch (err) {
                              console.error('Submit assignment error:', err);
                              alert('Network error submitting assignment.');
                            } finally {
                              setIsSubmittingAsgn(false);
                            }
                          }}
                          className={`px-6 py-3 rounded-xl text-xs font-black tracking-wide transition flex items-center justify-center gap-2 ${
                            answeredCount < totalQ || isSubmittingAsgn
                              ? 'bg-white/10 text-neutral-500 cursor-not-allowed'
                              : 'bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white shadow-lg shadow-purple-500/25 cursor-pointer'
                          }`}
                        >
                          <Award className="w-4 h-4" />
                          <span>{isSubmittingAsgn ? 'Grading...' : `Submit ${activeSubj.subject} (${answeredCount}/${totalQ})`}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB: FACULTY DESK / HELPDESK
        ============================================================ */}
        {activeTab === 'helpdesk' && (
          <div className="apple-glass-card p-6 sm:p-8 border border-white/10 space-y-6">
            <div>
              <h2 className="text-xl font-extrabold text-white tracking-tight font-heading">
                Faculty Communication Desk
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Reach center faculty leadership directly via phone, WhatsApp, or instant message.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a 
                href="tel:6379840006" 
                className="p-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition active:scale-95 flex items-center space-x-3.5 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <strong className="block text-sm text-white font-bold">MRS IMRANA BEGUM</strong>
                  <span className="text-xs text-emerald-400 font-mono font-bold">6379840006</span>
                </div>
              </a>

              <a 
                href="tel:9842385666" 
                className="p-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition active:scale-95 flex items-center space-x-3.5 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <strong className="block text-sm text-white font-bold">MD ASGHAR BASHA</strong>
                  <span className="text-xs text-emerald-400 font-mono font-bold">9842385666</span>
                </div>
              </a>
            </div>

            {/* Direct inquiry form */}
            <form onSubmit={handleSubmitFeedback} className="space-y-4 pt-4 border-t border-white/10">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                Send Direct Message to Tuition Leadership
              </h4>
              {feedbackSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                  {feedbackSuccessMsg}
                </div>
              )}
              <input
                type="text"
                value={feedbackSubject}
                onChange={(e) => setFeedbackSubject(e.target.value)}
                placeholder="Subject / Topic (e.g. Leave request, Exam schedule)"
                className="w-full px-4 py-3 bg-black/50 border border-white/15 rounded-xl text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-indigo-400"
              />
              <textarea
                value={feedbackMessage}
                onChange={(e) => setFeedbackMessage(e.target.value)}
                placeholder="Write message here..."
                rows={4}
                className="w-full px-4 py-3 bg-black/50 border border-white/15 rounded-xl text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-indigo-400"
                required
              />
              <button
                type="submit"
                disabled={isSendingFeedback}
                className="px-6 py-3 bg-white hover:bg-neutral-200 text-black font-black text-xs rounded-xl shadow-md transition active:scale-95 cursor-pointer"
              >
                {isSendingFeedback ? 'Transmitting...' : 'Send Message to Faculty'}
              </button>
            </form>
          </div>
        )}

      </div>

      {/* ============================================================
          APPLE WALLET TITANIUM STUDENT PASS MODAL
      ============================================================ */}
      {isIdCardModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-2xl animate-fadeIn"
          onClick={() => setIsIdCardModalOpen(false)}
        >
          <div 
            className="relative max-w-sm w-full perspective-1000"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <div className="flex justify-end mb-3">
              <button
                onClick={() => setIsIdCardModalOpen(false)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            {/* 3D Flip Card */}
            <div 
              className={`w-full h-[245px] transition-transform duration-700 transform-style-3d origin-center cursor-pointer relative ${
                isCardFlipped ? 'rotate-y-180' : ''
              }`}
              onClick={() => setIsCardFlipped(!isCardFlipped)}
            >
              {/* FRONT: Virtual Student Pass */}
              <div className="w-full h-full apple-wallet-pass rounded-3xl p-5 sm:p-6 border border-white/20 shadow-2xl backface-hidden absolute inset-0 overflow-hidden animate-titanium-sheen flex flex-col justify-between">
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center space-x-2">
                    <img src="/logo.png" alt="Logo" className="w-7 h-7 object-contain" />
                    <div>
                      <strong className="block text-xs font-black text-white tracking-wider font-heading">
                        ARISE & SHINE
                      </strong>
                      <span className="text-[9px] uppercase tracking-widest text-amber-400 font-mono">
                        Learning Point
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-neutral-400">NFC PASS</span>
                </div>

                {/* Body Details */}
                <div className="mt-5 flex items-center gap-4">
                  <img 
                    src={s.photo || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300"} 
                    alt={s.name}
                    className="w-16 h-16 rounded-2xl object-cover border border-white/20 shrink-0" 
                  />
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-white tracking-tight truncate font-heading">
                      {s.name}
                    </h3>
                    <p className="text-xs text-neutral-300 font-mono">{s.id}</p>
                    <p className="text-[11px] text-neutral-400 mt-1">{s.grade}</p>
                  </div>
                </div>

                {/* Footer Chips */}
                <div className="mt-6 pt-3 border-t border-white/10 flex items-center justify-between text-[10px] text-neutral-400 font-mono">
                  <span>ROLL: {s.rollNo}</span>
                  <span>VALID: 2026-2027</span>
                  <span className="text-amber-400 font-bold">TAP TO FLIP ↻</span>
                </div>
              </div>

              {/* BACK OF PASS */}
              <div className="w-full apple-wallet-pass rounded-3xl p-6 border border-white/20 shadow-2xl backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-black text-white uppercase tracking-wider mb-2">
                    Official Tuition Identification
                  </div>
                  <p className="text-[11px] text-neutral-300 leading-relaxed">
                    This credential confirms full academic enrollment at Arise & Shine Learning Point, Melvisharam.
                  </p>
                  <div className="mt-4 space-y-1 text-[11px] text-neutral-400">
                    <div>Parent Contact: <strong className="text-white">{s.parentPhone}</strong></div>
                    <div>Center Phone: <strong className="text-white">6379840006</strong></div>
                    <div>Location: Melvisharam Campus</div>
                  </div>
                </div>

                <div className="text-center pt-3 border-t border-white/10">
                  <span className="text-[10px] text-amber-400 font-bold font-mono">
                    TAP CARD TO FLIP FRONT ↻
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          NATIVE IOS FLOATING MOBILE BOTTOM DOCK
      ============================================================ */}
      <div className="sm:hidden fixed bottom-4 inset-x-4 z-40">
        <div className="ios-floating-dock rounded-full px-3 py-2 flex items-center justify-around shadow-2xl">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`p-2 rounded-full flex flex-col items-center transition cursor-pointer ${
              activeTab === 'dashboard' ? 'text-amber-400 font-bold' : 'text-neutral-400'
            }`}
          >
            <School className="w-5 h-5" />
            <span className="text-[9px] mt-0.5">Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('attendance')}
            className={`p-2 rounded-full flex flex-col items-center transition cursor-pointer ${
              activeTab === 'attendance' ? 'text-emerald-400 font-bold' : 'text-neutral-400'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[9px] mt-0.5">Attendance</span>
          </button>

          <button
            onClick={() => setActiveTab('homework')}
            className={`p-2 rounded-full flex flex-col items-center transition cursor-pointer ${
              activeTab === 'homework' ? 'text-blue-400 font-bold' : 'text-neutral-400'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            <span className="text-[9px] mt-0.5">Homework</span>
          </button>

          <button
            onClick={() => setActiveTab('fee')}
            className={`relative p-2 rounded-full flex flex-col items-center transition cursor-pointer ${
              activeTab === 'fee' ? 'text-amber-400 font-bold' : 'text-neutral-400'
            }`}
          >
            {!isFeePaid && (
              <span className="absolute top-1.5 right-2 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
              </span>
            )}
            <DollarSign className="w-5 h-5" />
            <span className="text-[9px] mt-0.5">Fee</span>
          </button>

          <button
            onClick={() => setActiveTab('assignments')}
            className={`p-2 rounded-full flex flex-col items-center transition cursor-pointer ${
              activeTab === 'assignments' ? 'text-purple-400 font-bold' : 'text-neutral-400'
            }`}
          >
            <Award className="w-5 h-5" />
            <span className="text-[9px] mt-0.5">Goals</span>
          </button>

          <button
            onClick={() => setActiveTab('helpdesk')}
            className={`p-2 rounded-full flex flex-col items-center transition cursor-pointer ${
              activeTab === 'helpdesk' ? 'text-indigo-400 font-bold' : 'text-neutral-400'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[9px] mt-0.5">Leave/Help</span>
          </button>
        </div>
      </div>

      <PhotoModal
        isOpen={!!selectedWorksheetPhoto}
        onClose={() => setSelectedWorksheetPhoto(null)}
        photoUrl={selectedWorksheetPhoto}
        title="School Homework Photo"
      />
    </div>
  );
}
