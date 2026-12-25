import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Gift, KeyRound, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BrandMark } from '../../components/BrandMark';
import { getDefaultInviteCode } from '../../lib/authLocal';
import { isValidEmail, isValidMobile, normalizeEmail, normalizeMobile } from '../../lib/validation';

type AuthMode = 'login' | 'register' | 'forgot';

export function LoginPage() {
  const {
    mobileNumber,
    registerWithMobilePassword,
    loginWithMobilePassword,
    loginDemoAccount,
    resetPasswordByMobile,
    pushToast,
  } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const refFromUrl = (searchParams.get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

  const [mode, setMode] = useState<AuthMode>(refFromUrl ? 'register' : 'login');
  const [identifier, setIdentifier] = useState(mobileNumber || '');
  const [mobile, setMobile] = useState(mobileNumber || '');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(() => refFromUrl || getDefaultInviteCode());
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (refFromUrl) {
      setInviteCode(refFromUrl);
      setMode('register');
    } else if (!inviteCode) {
      setInviteCode(getDefaultInviteCode());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refFromUrl]);

  const mobileReady = isValidMobile(mobile);
  const emailReady = isValidEmail(email);
  const inviteReady = /^[A-Z0-9]{4,16}$/.test(inviteCode.trim().toUpperCase());
  const isDemoIdFormat = /^[A-Za-z0-9._-]{4,32}$/.test(identifier.trim()) && !isValidMobile(identifier) && !isValidEmail(identifier);
  const identifierReady = isValidMobile(identifier) || isValidEmail(identifier) || isDemoIdFormat;

  const handleMobileChange = (raw: string) => {
    setMobile(normalizeMobile(raw));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const trimmed = identifier.trim();
    // Try Admin-generated Demo Account login first when a Demo ID is entered (only works if generated in Admin Panel!)
    if (!isValidMobile(trimmed) && !isValidEmail(trimmed)) {
      const demoRes = await loginDemoAccount(trimmed, password);
      setBusy(false);
      if (demoRes.ok) {
        navigate('/dashboard', { replace: true });
      } else {
        pushToast(demoRes.error || 'Demo account not found or invalid password.', 'error');
      }
      return;
    }
    const ok = await loginWithMobilePassword(trimmed, password);
    setBusy(false);
    if (ok) navigate('/dashboard', { replace: true });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobileReady) {
      pushToast('Please enter a valid 10-digit mobile number.', 'warning');
      return;
    }
    if (!emailReady) {
      pushToast('Please enter a valid email address.', 'warning');
      return;
    }
    if (!inviteReady) {
      pushToast('Invitation Code is required (4–16 letters/numbers).', 'warning');
      return;
    }
    setBusy(true);
    const ok = await registerWithMobilePassword({
      name,
      mobile,
      email: normalizeEmail(email),
      password,
      inviteCode: inviteCode.trim().toUpperCase(),
    });
    setBusy(false);
    if (ok) navigate('/dashboard', { replace: true });
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      pushToast('Passwords do not match.', 'warning');
      return;
    }
    setBusy(true);
    const ok = await resetPasswordByMobile(identifier, name, password);
    setBusy(false);
    if (ok) {
      setPassword('');
      setConfirmPassword('');
      setMode('login');
    }
  };

  return (
    <div className="min-h-screen royale-bg flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[360px] rounded-full bg-amber-400/14 blur-[110px] pointer-events-none" />
      <div className="absolute -bottom-24 -right-16 w-[380px] h-[300px] rounded-full bg-[#b87c08]/16 blur-[100px] pointer-events-none" />

      <div className="relative w-full max-w-md glass-panel rounded-[32px] p-6 sm:p-8 border border-amber-400/35 shadow-[0_30px_90px_rgba(0,0,0,0.85),0_0_45px_rgba(245,184,46,0.14)] space-y-5 animate-splash-crest">
        {/* Brand Crest */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <BrandMark size="lg" stacked />
        </div>

        {/* Login / Register Toggle */}
        {mode !== 'forgot' ? (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/55 border border-amber-400/20">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2.5 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-gradient-to-b from-[#FFD54F] to-[#D99B16] text-[#090702] shadow-[0_0_16px_rgba(245,184,46,0.38)]'
                  : 'text-slate-300 hover:text-amber-200'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2.5 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-gradient-to-b from-[#FFD54F] to-[#D99B16] text-[#090702] shadow-[0_0_16px_rgba(245,184,46,0.38)]'
                  : 'text-slate-300 hover:text-amber-200'
              }`}
            >
              Register
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between border-b border-amber-400/20 pb-3">
            <button
              type="button"
              onClick={() => setMode('login')}
              className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Login
            </button>
            <span className="text-xs font-display font-bold text-white inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-300" />
              Reset Password
            </span>
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label htmlFor="login-identifier" className="block text-xs font-semibold text-amber-200 mb-1.5">
                Mobile Number, Email or Demo ID *
              </label>
              <div className="relative">
                {identifier.includes('@') ? (
                  <Mail className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                ) : (
                  <Phone className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                )}
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  required
                  maxLength={120}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="10-digit mobile, email or Demo ID"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/35 focus:border-amber-300 pl-10 pr-3.5 py-2.5 text-sm font-medium text-white placeholder:text-slate-500 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="text-xs font-semibold text-amber-200">
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPassword('');
                    setConfirmPassword('');
                    setMode('forgot');
                  }}
                  className="text-[11px] font-semibold text-amber-300 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-200 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !identifierReady || !password}
              className="btn-3d-gold w-full py-3 rounded-xl font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              Login to ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-center text-xs text-slate-400 pt-0.5">
              New player?{' '}
              <button
                type="button"
                onClick={() => setMode('register')}
                className="font-semibold text-amber-300 hover:underline cursor-pointer"
              >
                Create Account (Invitation Code required)
              </button>
            </p>
          </form>
        )}

        {/* REGISTER FORM */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-amber-200 mb-1">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-mobile" className="block text-xs font-semibold text-amber-200 mb-1">
                Mobile Number *
              </label>
              <div className="flex items-center rounded-xl bg-black/55 border border-amber-400/35 focus-within:border-amber-300 overflow-hidden">
                <span className="px-3 py-2.5 text-xs font-mono font-bold text-amber-300 border-r border-amber-400/20 flex items-center gap-1 shrink-0">
                  <Phone className="w-3.5 h-3.5" />
                  +91
                </span>
                <input
                  id="reg-mobile"
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => handleMobileChange(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="flex-1 bg-transparent px-3 py-2.5 font-mono text-sm font-semibold tracking-wider text-white placeholder:text-slate-500 outline-none min-w-0"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-amber-200 mb-1">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-amber-200 mb-1">
                Create Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-200 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-invite" className="block text-xs font-semibold text-amber-200 mb-1">
                Invitation Code (Pre-filled · Editable) *
              </label>
              <div className="relative">
                <Gift className="w-4 h-4 text-amber-300/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-invite"
                  type="text"
                  required
                  minLength={4}
                  maxLength={16}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="Invitation code"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/35 focus:border-amber-300 pl-10 pr-3 py-2.5 font-mono text-sm uppercase text-amber-200 placeholder:text-slate-500 outline-none"
                />
              </div>
              <p className="text-[10px] text-amber-200/65 mt-1">
                Naye users pehle se dala hua code use karein, ya edit karke apne friend ka code daalein. Register par ₹11 Welcome Bonus milega!
              </p>
            </div>

            <button
              type="submit"
              disabled={busy || !mobileReady || !emailReady || !inviteReady || name.trim().length < 2 || password.length < 6}
              className="btn-3d-gold w-full py-3 rounded-xl font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              Register & Play (₹11 Bonus)
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-3.5">
            <div>
              <label htmlFor="fp-identifier" className="block text-xs font-semibold text-amber-200 mb-1">
                Registered Mobile Number or Email *
              </label>
              <div className="relative">
                {identifier.includes('@') ? (
                  <Mail className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                ) : (
                  <Phone className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                )}
                <input
                  id="fp-identifier"
                  type="text"
                  required
                  maxLength={120}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="10-digit mobile or email@example.com"
                  className="w-full rounded-xl bg-black/55 border border-amber-400/35 focus:border-amber-300 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="fp-name" className="block text-xs font-semibold text-amber-200 mb-1">
                Registered Full Name (Verify) *
              </label>
              <input
                id="fp-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter exact name used while registering"
                className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label htmlFor="fp-new" className="block text-xs font-semibold text-amber-200 mb-1">
                New Password *
              </label>
              <input
                id="fp-new"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label htmlFor="fp-confirm" className="block text-xs font-semibold text-amber-200 mb-1">
                Confirm New Password *
              </label>
              <input
                id="fp-confirm"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl bg-black/55 border border-amber-400/25 focus:border-amber-300 px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !identifierReady || !name.trim() || password.length < 6}
              className="btn-3d-gold w-full py-3 rounded-xl font-display font-extrabold text-sm cursor-pointer disabled:opacity-45"
            >
              Reset Password
            </button>
          </form>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-100/50">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-300/80 shrink-0" />
          <span>Salted password protection · Private mobile & bank info</span>
        </div>
      </div>
    </div>
  );
}
