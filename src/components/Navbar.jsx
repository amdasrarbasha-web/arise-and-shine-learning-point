import React from 'react';
import { 
  Phone, 
  LogOut, 
  Smartphone,
  Shield
} from 'lucide-react';

export default function Navbar({ 
  currentPortal, 
  setCurrentPortal, 
  activeStudent, 
  onStudentLogout, 
  isAdminLoggedIn, 
  onAdminLogout,
  onOpenInstallModal,
  isStandaloneApp 
}) {
  return (
    <header className="sticky top-0 z-40 bg-black/85 backdrop-blur-2xl border-b border-white/10 transition-all">
      {/* Top Micro Strip (Mobile-First, Zero Overlap) */}
      <div className="bg-white/[0.03] text-neutral-300 text-[10px] sm:text-[11px] py-1.5 px-3 sm:px-6 border-b border-white/5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-amber-400 font-extrabold uppercase tracking-wider text-[9px] bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
              <span>Melvisharam</span>
            </span>
            <span className="hidden sm:inline text-neutral-400 text-[11px]">
              Evening Tuition: 5:00 PM – 9:30 PM (LKG to 12th)
            </span>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0">
            <div className="flex items-center space-x-1 text-neutral-300 font-semibold">
              <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
              <a href="tel:6379840006" className="hover:text-white transition">6379840006</a>
              <span className="text-neutral-600">/</span>
              <a href="tel:9842385666" className="hover:text-white transition">9842385666</a>
            </div>

            {!isStandaloneApp && (
              <button
                type="button"
                onClick={onOpenInstallModal}
                className="bg-white hover:bg-neutral-200 text-black px-2.5 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm"
              >
                <Smartphone className="w-3 h-3" />
                <span>App</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Bar (Student App shows ONLY Student App — no Admin switcher) */}
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2">
        {/* Brand Logo & Name */}
        <div 
          onClick={() => currentPortal !== 'admin' && setCurrentPortal('student')} 
          className="flex items-center space-x-2.5 cursor-pointer group min-w-0"
        >
          <img 
            src="/logo.png" 
            alt="Arise & Shine Logo" 
            className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0" 
          />

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-xl font-black tracking-tight text-white font-heading truncate">
                ARISE &amp; SHINE
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/10 text-neutral-300 border border-white/10 hidden sm:inline-block">
                Learning Point
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-neutral-400 font-medium truncate">
              {currentPortal === 'admin' ? 'Admin Control Center' : 'Student & Parent Portal'}
            </p>
          </div>
        </div>

        {/* Right Side: Only Active User Actions (No Admin Switch in Student App) */}
        <div className="flex items-center space-x-2 shrink-0">
          {currentPortal === 'student' && activeStudent && (
            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-2 bg-white/5 px-2.5 py-1 rounded-full border border-white/10 max-w-[140px] sm:max-w-none">
                <img 
                  src={activeStudent.photo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(activeStudent.name)}`} 
                  alt={activeStudent.name}
                  className="w-6 h-6 rounded-full object-cover border border-white/20 bg-white shrink-0"
                />
                <span className="text-[11px] font-bold text-white truncate">{activeStudent.name}</span>
              </div>
              <button
                onClick={onStudentLogout}
                className="px-2.5 py-1.5 text-rose-400 hover:text-rose-300 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          )}

          {currentPortal === 'admin' && (
            <div className="flex items-center space-x-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[10px] font-bold">
                <Shield className="w-3 h-3" />
                <span>Admin</span>
              </span>
              {isAdminLoggedIn && (
                <button
                  onClick={onAdminLogout}
                  className="px-2.5 py-1.5 text-rose-400 hover:text-rose-300 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Exit Admin"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
