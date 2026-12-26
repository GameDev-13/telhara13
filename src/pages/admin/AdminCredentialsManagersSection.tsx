import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Power,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useAdminAuth, type ManagedAccount } from '../../contexts/AdminAuthContext';
import {
  ADMIN_PERMISSIONS,
  MANAGER_ROLE_PRESETS,
  type AdminPermissionKey,
} from '../../lib/adminPermissions';

const PERM_GROUPS: Array<'Core' | 'Game Ops' | 'Finance & Growth' | 'System'> = [
  'Core',
  'Game Ops',
  'Finance & Growth',
  'System',
];

function PermissionPicker({
  selected,
  onChange,
}: {
  selected: AdminPermissionKey[];
  onChange: (next: AdminPermissionKey[]) => void;
}) {
  const toggle = (key: AdminPermissionKey) => {
    if (selected.includes(key)) {
      onChange(selected.filter((k) => k !== key));
    } else {
      onChange([...selected, key]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {MANAGER_ROLE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange([...preset.permissions])}
            className="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 cursor-pointer transition-colors"
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange([])}
          className="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-amber-100/75 cursor-pointer"
        >
          Clear All
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {PERM_GROUPS.map((group) => {
          const items = ADMIN_PERMISSIONS.filter((p) => p.group === group);
          return (
            <div key={group} className="rounded-2xl bg-black/25 border border-amber-400/20 p-3 space-y-2">
              <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-amber-300/90 font-semibold">
                {group}
              </p>
              <div className="space-y-1.5">
                {items.map((perm) => {
                  const active = selected.includes(perm.key);
                  return (
                    <button
                      key={perm.key}
                      type="button"
                      onClick={() => toggle(perm.key)}
                      className={`w-full text-left flex items-start gap-2.5 rounded-xl px-2.5 py-2 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400/20 border-amber-400/45 text-amber-50'
                          : 'bg-white/[0.03] border-white/10 text-amber-100/65 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded-md shrink-0 flex items-center justify-center border ${
                          active ? 'bg-amber-400 border-amber-300 text-[#1c0308]' : 'border-amber-200/35'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold leading-tight">{perm.label}</span>
                        <span className="block text-[10.5px] text-amber-100/60 leading-snug mt-0.5">
                          {perm.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminCredentialsManagersSection() {
  const { pushToast, firebaseUser, isAdmin, adminRole } = useApp();
  const {
    status,
    session,
    isTokenSuperAdmin,
    refreshStatus,
    claimSuperAdmin,
    loginWithPassword,
    exchangeGoogleIdToken,
    logoutAdminSession,
    changeSuperAdminCredentials,
    ownerResetSuperAdminCredentials,
    listManagers,
    createManager,
    updateManager,
    deleteManager,
    updateHandover,
  } = useAdminAuth();

  // Inline unlock / claim state (when entered via Google Login)
  const [unlockId, setUnlockId] = useState('');
  const [unlockName, setUnlockName] = useState('Super Admin');
  const [unlockPass, setUnlockPass] = useState('');
  const [unlockConfirm, setUnlockConfirm] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState('');
  const [googleUnlockBusy, setGoogleUnlockBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);

  // Change Super Admin credentials form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newLoginId, setNewLoginId] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [credBusy, setCredBusy] = useState(false);

  // Handover state
  const [ownerAway, setOwnerAway] = useState(false);
  const [handoverNote, setHandoverNote] = useState('');
  const [handoverBusy, setHandoverBusy] = useState(false);

  // Manager list & create form
  const [managers, setManagers] = useState<ManagedAccount[]>([]);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [superLoginId, setSuperLoginId] = useState<string | null>(null);
  const [superUpdatedAt, setSuperUpdatedAt] = useState<number | null>(null);
  const [showCredPass, setShowCredPass] = useState(false);
  const [loadingManagers, setLoadingManagers] = useState(false);

  const [mgrName, setMgrName] = useState('');
  const [mgrLoginId, setMgrLoginId] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrShiftNote, setMgrShiftNote] = useState('');
  const [mgrPerms, setMgrPerms] = useState<AdminPermissionKey[]>([...MANAGER_ROLE_PRESETS[0].permissions]);
  const [createBusy, setCreateBusy] = useState(false);

  // Inline edit manager state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editShift, setEditShift] = useState('');
  const [editStatus, setEditStatus] = useState<ManagedAccount['status']>('active');
  const [editPerms, setEditPerms] = useState<AdminPermissionKey[]>([]);
  const [editNewPass, setEditNewPass] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadingManagers(true);
    const res = await listManagers();
    setLoadingManagers(false);
    if (res.ok && res.data) {
      setManagers(res.data.managers);
      setOwnerAway(res.data.ownerAway);
      setHandoverNote(res.data.handoverNote);
      setEnvConfigured(res.data.envConfigured);
      setSuperLoginId(res.data.superAdminLoginId);
      setSuperUpdatedAt(res.data.superAdminUpdatedAt || null);
      setNewLoginId(res.data.superAdminLoginId || '');
    }
  }, [listManagers]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (isTokenSuperAdmin) {
      setNewDisplayName(session?.displayName || 'Super Admin');
      loadData();
    }
  }, [isTokenSuperAdmin, session?.displayName, loadData]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockErr('');
    const needsClaim = Boolean(status && !status.envConfigured && !status.claimed);
    if (needsClaim) {
      if (
        unlockPass.length < 15 ||
        unlockPass.length > 128 ||
        !/[A-Za-z]/.test(unlockPass) ||
        !/\d/.test(unlockPass) ||
        !unlockPass.includes('@')
      ) {
        setUnlockErr('Password must be 15+ characters with at least one letter, one number, and @.');
        return;
      }
      if (unlockPass !== unlockConfirm) {
        setUnlockErr('Passwords do not match.');
        return;
      }
      setUnlockBusy(true);
      const res = await claimSuperAdmin({ loginId: unlockId, password: unlockPass, displayName: unlockName });
      setUnlockBusy(false);
      if (!res.ok) {
        setUnlockErr(res.error || 'Could not save Admin credentials.');
        return;
      }
      setUnlockPass('');
      setUnlockConfirm('');
      pushToast('Super Admin ID & Password created!', 'success');
    } else {
      setUnlockBusy(true);
      const res = await loginWithPassword(unlockId, unlockPass);
      setUnlockBusy(false);
      if (!res.ok) {
        setUnlockErr(res.error || 'Invalid credentials.');
        return;
      }
      setUnlockPass('');
      if (res.data?.role !== 'super_admin') {
        setUnlockErr('Only the Super Admin account can manage credentials and managers.');
        return;
      }
      pushToast('Super Admin controls unlocked!', 'success');
    }
  };

  const handleOwnerGoogleUnlock = async () => {
    if (!firebaseUser) return;
    setUnlockErr('');
    setGoogleUnlockBusy(true);
    try {
      const idToken = await firebaseUser.getIdToken(true);
      const res = await exchangeGoogleIdToken(idToken);
      if (!res.ok) {
        setUnlockErr(res.error || 'Could not verify Owner Google account.');
        return;
      }
      pushToast('Owner Google verified! Ab aap naya Admin/Manager ID & Passcode bana sakte hain.', 'success');
    } catch {
      setUnlockErr('Could not read Google sign-in token. Please try again.');
    } finally {
      setGoogleUnlockBusy(false);
    }
  };

  const isOwnerGoogleVerified = Boolean(firebaseUser && isAdmin && adminRole === 'super_admin');

  const handleChangeCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOwnerGoogleVerified && firebaseUser) {
      const strongOk =
        newPassword.length >= 15 &&
        newPassword.length <= 128 &&
        /[A-Za-z]/.test(newPassword) &&
        /\d/.test(newPassword) &&
        newPassword.includes('@');
      if (!strongOk) {
        pushToast('Password kam se kam 15 characters ka hona chahiye (alphabet + number + @).', 'warning');
        return;
      }
      if (newPassword !== newPasswordConfirm) {
        pushToast('New password and confirm password do not match.', 'warning');
        return;
      }
      setCredBusy(true);
      try {
        const idToken = await firebaseUser.getIdToken(true);
        const res = await ownerResetSuperAdminCredentials(idToken, {
          newLoginId: newLoginId.trim() || undefined,
          newDisplayName: newDisplayName.trim() || undefined,
          newPassword,
        });
        setCredBusy(false);
        if (!res.ok) {
          pushToast(res.error || 'Failed to save new credentials.', 'error');
          return;
        }
        setCurrentPassword('');
        setNewPassword('');
        setNewPasswordConfirm('');
        setEnvConfigured(false);
        setSuperLoginId(res.data?.loginId || newLoginId);
        setSuperUpdatedAt(Date.now());
        pushToast('Strong Super Admin ID & Password saved! All older sessions revoked.', 'success');
      } catch {
        setCredBusy(false);
        pushToast('Could not verify Owner Google session. Please try again.', 'error');
      }
      return;
    }

    if (newPassword) {
      const strongOk =
        newPassword.length >= 15 &&
        newPassword.length <= 128 &&
        /[A-Za-z]/.test(newPassword) &&
        /\d/.test(newPassword) &&
        newPassword.includes('@');
      if (!strongOk) {
        pushToast('New password must be 15+ characters with at least one letter, number, and @.', 'warning');
        return;
      }
    }
    if (newPassword && newPassword !== newPasswordConfirm) {
      pushToast('New password and confirm password do not match.', 'warning');
      return;
    }
    setCredBusy(true);
    const res = await changeSuperAdminCredentials({
      currentPassword,
      newLoginId: newLoginId.trim() || undefined,
      newDisplayName: newDisplayName.trim() || undefined,
      newPassword: newPassword || undefined,
    });
    setCredBusy(false);
    if (!res.ok) {
      pushToast(res.error || 'Failed to update credentials.', 'error');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setEnvConfigured(false);
    setSuperLoginId(res.data?.loginId || newLoginId);
    setSuperUpdatedAt(Date.now());
    pushToast('Admin ID & Password updated! All older sessions revoked.', 'success');
  };

  const handleSaveHandover = async (nextAway?: boolean) => {
    const target = nextAway !== undefined ? nextAway : ownerAway;
    setHandoverBusy(true);
    const res = await updateHandover(target, handoverNote);
    setHandoverBusy(false);
    if (!res.ok || !res.data) {
      pushToast(res.error || 'Could not save handover mode.', 'error');
      return;
    }
    setOwnerAway(res.data.ownerAway);
    setHandoverNote(res.data.handoverNote);
    pushToast(
      res.data.ownerAway ? 'Owner Away / Manager Handover Mode turned ON!' : 'Owner Back Online — Handover banner turned OFF.',
      'success'
    );
  };

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mgrPerms.length === 0) {
      pushToast('Select at least one permission right for the manager.', 'warning');
      return;
    }
    setCreateBusy(true);
    const res = await createManager({
      displayName: mgrName,
      loginId: mgrLoginId,
      password: mgrPassword,
      linkedEmail: mgrEmail,
      shiftNote: mgrShiftNote,
      permissions: mgrPerms,
    });
    setCreateBusy(false);
    if (!res.ok) {
      pushToast(res.error || 'Failed to create manager.', 'error');
      return;
    }
    setMgrName('');
    setMgrLoginId('');
    setMgrPassword('');
    setMgrEmail('');
    setMgrShiftNote('');
    pushToast(`Manager "${mgrName}" created! Share their ID & Password securely.`, 'success');
    loadData();
  };

  const openEdit = (m: ManagedAccount) => {
    setEditingId(m.id);
    setEditName(m.displayName);
    setEditEmail(m.linkedEmail);
    setEditShift(m.shiftNote);
    setEditStatus(m.status);
    setEditPerms([...m.permissions]);
    setEditNewPass('');
  };

  const handleSaveEdit = async (id: string) => {
    if (editPerms.length === 0) {
      pushToast('Keep at least one right checked, or set status to Off Duty.', 'warning');
      return;
    }
    setEditBusy(true);
    const res = await updateManager(id, {
      displayName: editName,
      linkedEmail: editEmail,
      shiftNote: editShift,
      status: editStatus,
      permissions: editPerms,
      newPassword: editNewPass || undefined,
    });
    setEditBusy(false);
    if (!res.ok) {
      pushToast(res.error || 'Could not update manager rights.', 'error');
      return;
    }
    setEditingId(null);
    setEditNewPass('');
    pushToast('Manager rights & settings updated live!', 'success');
    loadData();
  };

  const handleQuickStatus = async (m: ManagedAccount) => {
    const nextStatus = m.status === 'active' ? 'off_duty' : 'active';
    const res = await updateManager(m.id, { status: nextStatus });
    if (!res.ok) {
      pushToast(res.error || 'Could not toggle manager duty status.', 'error');
      return;
    }
    pushToast(
      `${m.displayName} is now ${nextStatus === 'active' ? 'ACTIVE (can log in)' : 'OFF DUTY (login blocked)'}.`,
      'info'
    );
    loadData();
  };

  const handleDelete = async (id: string) => {
    const res = await deleteManager(id);
    if (!res.ok) {
      pushToast(res.error || 'Could not delete manager.', 'error');
      return;
    }
    setConfirmDeleteId(null);
    pushToast('Manager account removed.', 'info');
    loadData();
  };

  // Locked gate when signed in via Google without password session
  if (!isTokenSuperAdmin) {
    const needsClaim = Boolean(status && !status.envConfigured && !status.claimed);
    const canGoogleUnlock = Boolean(firebaseUser && isAdmin && adminRole === 'super_admin');
    return (
      <div className="glass-panel rounded-3xl p-6 space-y-4 border border-amber-400/35">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
            {needsClaim ? <KeyRound className="w-5 h-5 text-amber-300" /> : <Lock className="w-5 h-5 text-amber-300" />}
          </div>
          <div>
            <h2 className="font-display font-bold text-lg text-white">
              {needsClaim ? 'Set Up Super Admin ID & Password' : 'Unlock Admin Password & Manager Controls'}
            </h2>
            <p className="text-xs text-amber-100/75 mt-0.5 leading-relaxed">
              {needsClaim
                ? 'First-time setup: create your Super Admin Login ID & Password to enable password login, password changes, and Manager accounts with custom rights.'
                : canGoogleUnlock
                ? 'Aap Owner Google account se signed in hain — niche button se seedha unlock karke naya Admin / Manager ID & Passcode bana sakte hain, ya purana Super Admin password use karein.'
                : 'Enter your Super Admin ID and Password to change credentials or create/edit Manager accounts.'}
            </p>
          </div>
        </div>

        {canGoogleUnlock && (
          <div className="rounded-2xl bg-amber-400/10 border border-amber-400/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-amber-100">
              <p className="font-semibold text-amber-200">Verified Owner Google Sign-In Detected</p>
              <p className="text-amber-100/75">Verified Owner Google session active — password daale bina instant unlock karein.</p>
            </div>
            <button
              type="button"
              disabled={googleUnlockBusy}
              onClick={handleOwnerGoogleUnlock}
              className="btn-3d-gold py-2.5 px-5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              {googleUnlockBusy ? 'Verifying...' : 'Unlock with Owner Google'}
            </button>
          </div>
        )}

        <form onSubmit={handleUnlock} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          {needsClaim && (
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={unlockName}
                onChange={(e) => setUnlockName(e.target.value)}
                className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none"
                placeholder="Super Admin"
              />
            </div>
          )}
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Super Admin ID *</label>
            <input
              type="text"
              required
              value={unlockId}
              onChange={(e) => setUnlockId(e.target.value)}
              autoComplete="username"
              className="w-full border rounded-xl px-3.5 py-2 text-sm font-mono outline-none"
              placeholder="Enter Super Admin ID"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">
              {needsClaim ? 'New Password (15+ chars: A-Z, 0-9, @) *' : 'Current Password *'}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={needsClaim ? 15 : undefined}
                value={unlockPass}
                onChange={(e) => setUnlockPass(e.target.value)}
                autoComplete={needsClaim ? 'new-password' : 'current-password'}
                className="w-full border rounded-xl px-3.5 py-2 pr-9 text-sm outline-none"
                placeholder={needsClaim ? 'Min 15 chars with A-Z, 0-9, @' : 'Password'}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-amber-200/70 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          {needsClaim && (
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Confirm Password *</label>
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={15}
                value={unlockConfirm}
                onChange={(e) => setUnlockConfirm(e.target.value)}
                autoComplete="new-password"
                className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none"
                placeholder="Confirm password"
              />
            </div>
          )}
          <button
            type="submit"
            disabled={unlockBusy}
            className="btn-3d-gold py-2.5 px-5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {unlockBusy ? 'Verifying...' : needsClaim ? 'Save & Unlock' : 'Unlock Controls'}
          </button>
        </form>
        {unlockErr && (
          <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3.5 py-2">
            {unlockErr}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Super Admin ID & Password + Owner Away Handover Mode */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleChangeCredentials} className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-300" />
                Change Super Admin ID &amp; Password
              </h2>
              <p className="text-[11px] text-amber-200/70 mt-0.5">
                Current Login ID: <span className="font-mono text-amber-300 font-semibold">{superLoginId || session?.loginId}</span>
                {superUpdatedAt ? (
                  <span className="block text-[10px] text-amber-200/55 mt-0.5">
                    Last updated: {new Date(superUpdatedAt).toLocaleString()}
                  </span>
                ) : null}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
              {envConfigured ? 'BOOTSTRAP' : 'SCRYPT HASHED'}
            </span>
          </div>

          {isOwnerGoogleVerified ? (
            <p className="text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 rounded-xl px-3.5 py-2.5 leading-relaxed">
              Verified Owner Google active! Purana password daale bina naya permanent Super Admin ID &amp; strong password set karein. Saving revokes all older sessions.
            </p>
          ) : envConfigured ? (
            <p className="text-xs text-amber-200 bg-amber-400/15 border border-amber-400/35 rounded-xl px-3.5 py-2.5 leading-relaxed">
              Initial bootstrap credentials active. Verify your current password below to save a permanent salted-hash password.
            </p>
          ) : (
            <p className="text-[11px] text-amber-100/70 bg-black/25 border border-amber-400/20 rounded-xl px-3.5 py-2 leading-relaxed">
              Updating credentials immediately signs out all other active Super Admin sessions.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Admin Display Name</label>
              <input
                type="text"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                maxLength={60}
                className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Admin Login ID</label>
              <input
                type="text"
                value={newLoginId}
                onChange={(e) => setNewLoginId(e.target.value)}
                maxLength={80}
                className="w-full border rounded-xl px-3.5 py-2 text-xs font-mono outline-none"
              />
            </div>
          </div>

          {!isOwnerGoogleVerified && (
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Current Password *</label>
              <div className="relative">
                <input
                  type={showCredPass ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Verify current password to save changes"
                  className="w-full border rounded-xl px-3.5 py-2 pr-9 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCredPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-amber-200/70 hover:text-amber-200 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showCredPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">
                {isOwnerGoogleVerified || envConfigured
                  ? 'New Password (15+ chars) *'
                  : 'New Password (leave blank to keep)'}
              </label>
              <div className="relative">
                <input
                  type={showCredPass ? 'text' : 'password'}
                  required={isOwnerGoogleVerified || envConfigured}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="15+ chars with letter, number & @"
                  className="w-full border rounded-xl px-3.5 py-2 pr-9 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCredPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-amber-200/70 hover:text-amber-200 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showCredPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Confirm New Password</label>
              <input
                type={showCredPass ? 'text' : 'password'}
                required={isOwnerGoogleVerified || envConfigured || Boolean(newPassword)}
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="Re-enter new password"
                className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
              />
            </div>
          </div>

          {(isOwnerGoogleVerified || envConfigured || newPassword.length > 0) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10.5px] font-medium">
              {[
                { ok: newPassword.length >= 15, label: '15+ characters' },
                { ok: /[A-Za-z]/.test(newPassword), label: 'Has letter' },
                { ok: /\d/.test(newPassword), label: 'Has number' },
                { ok: newPassword.includes('@'), label: 'Has @ symbol' },
                { ok: Boolean(newPassword && newPassword === newPasswordConfirm), label: 'Passwords match' },
              ].map((rule) => (
                <span
                  key={rule.label}
                  className={`px-2 py-1 rounded-lg border text-center ${
                    rule.ok
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : 'bg-black/25 border-amber-400/15 text-amber-200/55'
                  }`}
                >
                  {rule.ok ? '✓ ' : '· '}
                  {rule.label}
                </span>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={credBusy}
            className="btn-3d-gold w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {credBusy ? 'Updating...' : 'Save New Admin ID & Password'}
          </button>
        </form>

        {/* Owner Away / Manager Handover */}
        <div className="glass-panel rounded-3xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-amber-300" />
                  Owner Away / Manager Handover
                </h2>
                <p className="text-xs text-amber-100/70 mt-0.5">
                  Jab aap off rahein, is switch ko ON kar dein — sabhi Managers ko top par aapka handover note dikhega.
                </p>
              </div>
              <button
                type="button"
                disabled={handoverBusy}
                onClick={() => handleSaveHandover(!ownerAway)}
                className={`w-14 h-8 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  ownerAway ? 'bg-amber-400' : 'bg-white/15'
                }`}
                aria-label="Toggle owner away handover mode"
              >
                <div
                  className={`w-6 h-6 rounded-full transition-transform ${
                    ownerAway ? 'translate-x-6 bg-[#1c0308]' : 'bg-white'
                  }`}
                />
              </button>
            </div>

            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                ownerAway
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-100'
                  : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
              }`}
            >
              Status: <strong>{ownerAway ? 'ON — Managers on Duty' : 'OFF — Owner Active'}</strong>
            </div>

            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Handover Instructions for Managers</label>
              <textarea
                rows={4}
                maxLength={300}
                value={handoverNote}
                onChange={(e) => setHandoverNote(e.target.value)}
                className="w-full border rounded-xl px-3.5 py-2.5 text-xs outline-none resize-none"
                placeholder="e.g., Approve verified UPI deposits, reply to tickets, do not edit QR/UPI without call."
              />
            </div>
          </div>

          <button
            type="button"
            disabled={handoverBusy}
            onClick={() => handleSaveHandover()}
            className="btn-3d-emerald w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {handoverBusy ? 'Saving...' : 'Save Handover Note'}
          </button>
        </div>
      </div>

      {/* 2. Create Manager Account */}
      <form onSubmit={handleCreateManager} className="glass-panel rounded-3xl p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-amber-300" />
            Create Admin / Manager ID &amp; Passcode
          </h2>
          <p className="text-xs text-amber-100/70 mt-0.5">
            Apni pasand ka ID aur 8+ char Passcode banayein. <strong>Full Admin (All Rights)</strong> select karne par yeh ID <span className="font-mono text-amber-300">/admin</span> par poore access ke saath login karegi, ya custom rights choose karein.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Manager Name *</label>
            <input
              type="text"
              required
              value={mgrName}
              onChange={(e) => setMgrName(e.target.value)}
              maxLength={60}
              placeholder="e.g., Rahul Sharma"
              className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Login ID *</label>
            <input
              type="text"
              required
              value={mgrLoginId}
              onChange={(e) => setMgrLoginId(e.target.value)}
              maxLength={80}
              placeholder="e.g., rahul_mgr"
              className="w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Password (min 8) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={mgrPassword}
              onChange={(e) => setMgrPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Min 8 chars"
              className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Shift Note (optional)</label>
            <input
              type="text"
              value={mgrShiftNote}
              onChange={(e) => setMgrShiftNote(e.target.value)}
              maxLength={200}
              placeholder="Night shift / 9PM–8AM"
              className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Google Email (optional)</label>
            <input
              type="email"
              value={mgrEmail}
              onChange={(e) => setMgrEmail(e.target.value)}
              maxLength={120}
              placeholder="For Firestore cloud sync"
              className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-200">
              Assign Manager Rights ({mgrPerms.length} / {ADMIN_PERMISSIONS.length} selected)
            </p>
          </div>
          <PermissionPicker selected={mgrPerms} onChange={setMgrPerms} />
        </div>

        <button
          type="submit"
          disabled={createBusy}
          className="btn-3d-gold px-6 py-3 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          {createBusy ? 'Creating Account...' : 'Create ID & Passcode with Selected Rights'}
        </button>
      </form>

      {/* 3. Active Managers & Live Rights Editor */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-300" />
            Managers List &amp; Edit Rights ({managers.length})
          </h2>
          {loadingManagers && <span className="text-[11px] text-amber-200/70">Refreshing...</span>}
        </div>

        {managers.length === 0 ? (
          <div className="rounded-2xl bg-black/25 border border-amber-400/15 p-8 text-center text-xs text-amber-100/70">
            No Manager accounts created yet. Create one above so they can handle operations when you are offline.
          </div>
        ) : (
          <div className="space-y-3">
            {managers.map((m) => {
              const isEditing = editingId === m.id;
              return (
                <div
                  key={m.id}
                  className="rounded-2xl bg-black/25 border border-amber-400/20 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display font-bold text-sm text-white">{m.displayName}</p>
                        <span className="font-mono text-[11px] text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-lg">
                          ID: {m.loginId}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                            m.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                              : m.status === 'off_duty'
                              ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                          }`}
                        >
                          {m.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-100/65 mt-1">
                        {m.permissions.length} / {ADMIN_PERMISSIONS.length} rights active
                        {m.shiftNote ? ` · Shift: ${m.shiftNote}` : ''}
                        {m.lastLoginAt ? ` · Last login: ${new Date(m.lastLoginAt).toLocaleString()}` : ' · Never logged in'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(m)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                          m.status === 'active'
                            ? 'bg-amber-500/15 border-amber-400/35 text-amber-200 hover:bg-amber-500/25'
                            : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {m.status === 'active' ? 'Set Off Duty' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : openEdit(m))}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-amber-400/30 text-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isEditing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                        {isEditing ? 'Close' : 'Edit Rights'}
                      </button>
                      {confirmDeleteId === m.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id)}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-rose-500 text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-xl text-[11px] bg-white/10 text-amber-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(m.id)}
                          className="p-1.5 rounded-xl border border-rose-400/30 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                          aria-label={`Delete manager ${m.displayName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Permission Chips */}
                  {!isEditing && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.permissions.map((pk) => {
                        const meta = ADMIN_PERMISSIONS.find((p) => p.key === pk);
                        return (
                          <span
                            key={pk}
                            className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/[0.06] text-amber-100/85 border border-white/10"
                          >
                            {meta?.label || pk}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Edit Drawer */}
                  {isEditing && (
                    <div className="pt-3 border-t border-amber-400/20 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-[10.5px] text-amber-200/80 mb-1">Display Name</label>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-amber-200/80 mb-1">Account Status</label>
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as ManagedAccount['status'])}
                            className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                          >
                            <option value="active">Active (Can Login)</option>
                            <option value="off_duty">Off Duty (Paused)</option>
                            <option value="suspended">Suspended (Blocked)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-amber-200/80 mb-1">Shift Note</label>
                          <input
                            type="text"
                            value={editShift}
                            onChange={(e) => setEditShift(e.target.value)}
                            className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-amber-200/80 mb-1">Google Email</label>
                          <input
                            type="email"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                            className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-amber-200/80 mb-1">Reset Password (optional)</label>
                          <input
                            type="password"
                            value={editNewPass}
                            onChange={(e) => setEditNewPass(e.target.value)}
                            autoComplete="new-password"
                            placeholder="Leave blank to keep"
                            className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                          />
                        </div>
                      </div>

                      <PermissionPicker selected={editPerms} onChange={setEditPerms} />

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={editBusy}
                          onClick={() => handleSaveEdit(m.id)}
                          className="btn-3d-gold px-5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {editBusy ? 'Saving...' : 'Save Manager Rights'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 text-amber-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
