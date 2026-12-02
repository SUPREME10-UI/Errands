import { useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword
} from 'firebase/auth';
import { Camera, KeyRound, Save, UserRound } from 'lucide-react';
import { auth } from '../firebaseConfig';
import { useAuth } from '../context/AuthContext';
import {
  getUserProfilePicture,
  saveUserProfilePicture,
  updateUserProfile
} from '../lib/dbHelper';
import { isDemoUser } from '../lib/runtimeMode';
import { createProfilePictureDataUrl } from '../lib/profilePicture';
import './account-settings.css';

export default function AccountSettings({ variant = 'client' }) {
  const { currentUser, userData, updateUserData } = useAuth();
  const [profile, setProfile] = useState({
    name: userData?.name || '',
    phone: userData?.phone || '',
    address: userData?.address || ''
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);
  const [profilePicture, setProfilePicture] = useState('');
  const [pictureMessage, setPictureMessage] = useState('');
  const [pictureSaving, setPictureSaving] = useState(false);
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState(null);
  const demoUser = isDemoUser(currentUser);
  const supportsPassword = currentUser?.providerData?.some(provider => provider.providerId === 'password');

  useEffect(() => {
    setProfile({
      name: userData?.name || currentUser?.displayName || '',
      phone: userData?.phone || '',
      address: userData?.address || ''
    });
  }, [currentUser?.displayName, userData?.address, userData?.name, userData?.phone]);

  useEffect(() => {
    let active = true;
    let imageUrl = '';
    if (!currentUser?.uid) return undefined;

    getUserProfilePicture(currentUser.uid).then(url => {
      imageUrl = url || '';
      if (active) setProfilePicture(imageUrl);
      else if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    }).catch(error => {
      console.error('Unable to load account profile photo:', error);
      if (active) setPictureMessage({ type: 'error', text: error.message || 'Unable to load your profile photo.' });
    });

    return () => {
      active = false;
      if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    };
  }, [currentUser?.uid]);

  const handleProfileSave = async event => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);
    try {
      const updatedProfile = await updateUserProfile(currentUser.uid, {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim()
      });
      updateUserData(updatedProfile);
      setProfileMessage({ type: 'success', text: 'Your account details have been saved.' });
    } catch (error) {
      setProfileMessage({ type: 'error', text: error.message || 'Unable to save your account details.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePictureChange = async event => {
    const file = event.target.files?.[0];
    if (!file || !currentUser?.uid) return;

    setPictureSaving(true);
    setPictureMessage('');
    try {
      const dataUrl = await createProfilePictureDataUrl(file);
      await saveUserProfilePicture(currentUser.uid, dataUrl);
      if (profilePicture.startsWith('blob:')) URL.revokeObjectURL(profilePicture);
      setProfilePicture(dataUrl);
      setPictureMessage({ type: 'success', text: 'Profile photo updated.' });
    } catch (error) {
      setPictureMessage({ type: 'error', text: error.message || 'Unable to save your profile photo.' });
    } finally {
      event.target.value = '';
      setPictureSaving(false);
    }
  };

  const handlePasswordChange = async event => {
    event.preventDefault();
    setPasswordMessage(null);
    if (password.next.length < 6) {
      setPasswordMessage({ type: 'error', text: 'Use a new password with at least 6 characters.' });
      return;
    }
    if (password.next !== password.confirm) {
      setPasswordMessage({ type: 'error', text: 'The new passwords do not match.' });
      return;
    }

    setPasswordSaving(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, password.current);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, password.next);
      setPassword({ current: '', next: '', confirm: '' });
      setPasswordMessage({ type: 'success', text: 'Your password has been changed.' });
    } catch (error) {
      const message = error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password'
        ? 'Your current password is incorrect.'
        : error.code === 'auth/weak-password'
          ? 'Use a stronger password with at least 6 characters.'
          : error.code === 'auth/requires-recent-login'
            ? 'Please sign out and sign in again before changing your password.'
            : error.message || 'Unable to change your password.';
      setPasswordMessage({ type: 'error', text: message });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setPasswordSaving(true);
    setPasswordMessage(null);
    try {
      await sendPasswordResetEmail(auth, currentUser.email);
      setPasswordMessage({ type: 'success', text: `Password reset instructions were sent to ${currentUser.email}.` });
    } catch (error) {
      setPasswordMessage({ type: 'error', text: error.message || 'Unable to send a password reset email.' });
    } finally {
      setPasswordSaving(false);
    }
  };

  const photoControl = (
    <div className="account-settings-photo">
      <div className="account-settings-avatar">
        {profilePicture
          ? <img src={profilePicture} alt="Your profile" />
          : <UserRound size={28} aria-hidden="true" />}
      </div>
      <div>
        <label className="account-settings-photo-button">
          <Camera size={16} />
          {pictureSaving ? 'Uploading…' : 'Change profile photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePictureChange}
            disabled={pictureSaving}
            hidden
          />
        </label>
        <p>JPEG, PNG or WebP. Images are resized before saving.</p>
        {pictureMessage && (
          <div className={`account-settings-message ${pictureMessage.type}`} role={pictureMessage.type === 'error' ? 'alert' : 'status'}>
            {pictureMessage.text}
          </div>
        )}
      </div>
    </div>
  );

  const profileForm = (
    <form className="account-settings-form" onSubmit={handleProfileSave}>
      <label>
        Full name
        <input
          value={profile.name}
          onChange={event => setProfile(current => ({ ...current, name: event.target.value }))}
          maxLength={255}
          required
          autoComplete="name"
        />
      </label>
      <label>
        Email address
        <input value={currentUser?.email || ''} disabled autoComplete="email" />
        <small>Email changes are managed through account support.</small>
      </label>
      <label>
        Phone number
        <input
          value={profile.phone}
          onChange={event => setProfile(current => ({ ...current, phone: event.target.value }))}
          maxLength={100}
          autoComplete="tel"
        />
      </label>
      <label className="account-settings-wide">
        Address
        <textarea
          value={profile.address}
          onChange={event => setProfile(current => ({ ...current, address: event.target.value }))}
          maxLength={500}
          rows={3}
          autoComplete="street-address"
        />
      </label>
      {profileMessage && (
        <div className={`account-settings-message ${profileMessage.type}`} role={profileMessage.type === 'error' ? 'alert' : 'status'}>
          {profileMessage.text}
        </div>
      )}
      <button className="account-settings-submit" type="submit" disabled={profileSaving || !profile.name.trim()}>
        <Save size={16} />
        {profileSaving ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  );

  const securitySection = (
    <section className="account-settings-card account-settings-security">
      <div className="account-settings-heading">
        <span className="account-settings-heading-icon"><KeyRound size={19} /></span>
        <div>
          <h2>{variant === 'admin' ? 'Sign-in security' : 'Password & security'}</h2>
          <p>{variant === 'employee' || variant === 'rider'
            ? 'Secure your work account and protect access to your portal.'
            : 'Keep your account protected with a strong password.'}</p>
        </div>
      </div>
      {demoUser ? (
        <p className="account-settings-note">Password changes are unavailable in demo mode.</p>
      ) : supportsPassword ? (
        <form className="account-settings-form account-settings-password-form" onSubmit={handlePasswordChange}>
          <label>
            Current password
            <input
              type="password"
              value={password.current}
              onChange={event => setPassword(current => ({ ...current, current: event.target.value }))}
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            New password
            <input
              type="password"
              value={password.next}
              onChange={event => setPassword(current => ({ ...current, next: event.target.value }))}
              autoComplete="new-password"
              minLength={6}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              value={password.confirm}
              onChange={event => setPassword(current => ({ ...current, confirm: event.target.value }))}
              autoComplete="new-password"
              minLength={6}
              required
            />
          </label>
          {passwordMessage && (
            <div className={`account-settings-message ${passwordMessage.type}`} role={passwordMessage.type === 'error' ? 'alert' : 'status'}>
              {passwordMessage.text}
            </div>
          )}
          <button className="account-settings-submit" type="submit" disabled={passwordSaving}>
            <KeyRound size={16} />
            {passwordSaving ? 'Updating…' : 'Change password'}
          </button>
        </form>
      ) : (
        <div className="account-settings-reset">
          <p>This account uses a sign-in provider. Request an email link to reset its password.</p>
          {passwordMessage && (
            <div className={`account-settings-message ${passwordMessage.type}`} role={passwordMessage.type === 'error' ? 'alert' : 'status'}>
              {passwordMessage.text}
            </div>
          )}
          <button className="account-settings-submit" type="button" onClick={handlePasswordReset} disabled={passwordSaving}>
            <KeyRound size={16} />
            {passwordSaving ? 'Sending…' : 'Send password reset link'}
          </button>
        </div>
      )}
    </section>
  );

  return (
    variant === 'admin' ? (
      <div className="account-settings account-settings--admin">
        <aside className="account-settings-admin-summary">
          <span className="account-settings-eyebrow">ADMIN ACCOUNT</span>
          <div className="account-settings-admin-name">{profile.name || 'Administrator'}</div>
          <div className="account-settings-admin-email">{currentUser?.email}</div>
          <p>Manage your personal profile and sign-in security. Administrative access is controlled separately.</p>
        </aside>
        <div className="account-settings-admin-content">
          <section className="account-settings-card account-settings-profile">
            <div className="account-settings-heading">
              <span className="account-settings-heading-icon"><UserRound size={19} /></span>
              <div><h2>Administrator profile</h2><p>Keep your contact details current for the operations team.</p></div>
            </div>
            {profileForm}
          </section>
          {securitySection}
        </div>
      </div>
    ) : variant === 'employee' ? (
      <div className="account-settings account-settings--employee">
        <div className="account-settings-employee-intro">
          <span className="account-settings-eyebrow">TEAM ACCOUNT</span>
          <h2>Front desk profile</h2>
          <p>These details are used by the operations team to identify and contact you.</p>
        </div>
        <div className="account-settings-employee-grid">
          <section className="account-settings-card account-settings-profile">
            {photoControl}
            {profileForm}
          </section>
          <div className="account-settings-employee-side">
            <div className="account-settings-work-note">
              <strong>Work account</strong>
              <p>Your sign-in email and staff role are managed by an administrator.</p>
            </div>
            {securitySection}
          </div>
        </div>
      </div>
    ) : variant === 'rider' ? (
      <div className="account-settings account-settings--rider">
        <section className="account-settings-card account-settings-rider-profile">
          <div className="account-settings-rider-banner">
            <span className="account-settings-eyebrow">RIDER ACCOUNT</span>
            <h2>Personal details</h2>
            <p>Keep your contact information up to date for dispatch and client coordination.</p>
          </div>
          <div className="account-settings-rider-grid">
            {photoControl}
            {profileForm}
          </div>
        </section>
        <div className="account-settings-rider-security">
          {securitySection}
          <p className="account-settings-work-note">Vehicle details and on-duty availability are managed from your rider workspace.</p>
        </div>
      </div>
    ) : (
      <div className="account-settings account-settings--client">
        <section className="account-settings-card account-settings-client-profile">
          <div className="account-settings-client-hero">
            {photoControl}
            <div>
              <h2>{profile.name || 'Your profile'}</h2>
              <p>{currentUser?.email}</p>
            </div>
          </div>
          <div className="account-settings-heading">
            <span className="account-settings-heading-icon"><UserRound size={19} /></span>
            <div><h2>Contact details</h2><p>Update the details we use to coordinate your errands.</p></div>
          </div>
          {profileForm}
        </section>
        {securitySection}
      </div>
    )
  );
}
