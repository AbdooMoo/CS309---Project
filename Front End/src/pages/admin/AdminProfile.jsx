import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, Edit3, User, Lock, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usersApi } from '../../services/api';
import ConfirmationModal from './components/ConfirmationModal';
import { getInitials, formatDate, formatDateTime, formatRoleLabel } from './utils/adminHelpers';
import './AdminProfile.css';

function buildProfileState(user) {
  return {
    fullName: user?.fullName || 'Administrator',
    email: user?.email || '',
    phone: user?.phone || '',
    department: user?.department || '',
    jobTitle: user?.jobTitle || '',
    adminId: user?.universityId || 'Not assigned',
    role: formatRoleLabel(user?.role || 'admin'),
    status: user?.status || 'Active',
    accountCreated: user?.createdAt ? formatDate(user.createdAt) : 'Not available',
    lastLogin: user?.lastLogin ? formatDateTime(user.lastLogin) : 'Not tracked by backend',
    accessScope: 'Full System Access (Users, Courses, Sessions, Attendance)',
    profilePicture: user?.profilePicture || '',
  };
}

export default function AdminProfile({ onNotify, onProfileUpdated }) {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(() => buildProfileState(user));
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [pendingProfileUpdate, setPendingProfileUpdate] = useState(null);
  const [personalForm, setPersonalForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    department: '',
    jobTitle: '',
  });
  const [errors, setErrors] = useState({});

  const [previewImage, setPreviewImage] = useState(null);
  const [previewFileName, setPreviewFileName] = useState('');
  const [savingImage, setSavingImage] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setProfile((prev) => ({
      ...buildProfileState(user),
      profilePicture: user?.profilePicture || prev.profilePicture || '',
    }));
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user?._id) return undefined;
    usersApi
      .getById(user._id)
      .then((freshUser) => {
        if (!active || !freshUser) return;
        updateUser(freshUser);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?._id]);

  const notify = (type, message) => {
    if (onNotify) onNotify(type, message);
  };

  const validatePersonalForm = () => {
    const errs = {};
    const trimmedName = (personalForm.fullName || '').trim();
    const trimmedEmail = (personalForm.email || '').trim();
    const trimmedPhone = (personalForm.phone || '').trim();
    const trimmedDept = (personalForm.department || '').trim();
    const trimmedJob = (personalForm.jobTitle || '').trim();

    if (!trimmedName) {
      errs.fullName = 'Full name is required.';
    } else if (trimmedName.length < 3) {
      errs.fullName = 'Full name must be at least 3 characters.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail) {
      errs.email = 'Email address is required.';
    } else if (!emailRegex.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email format (e.g. user@university.edu).';
    }

    const phoneRegex = /^\+?[0-9\s\-()]{8,20}$/;
    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (!trimmedPhone) {
      errs.phone = 'Phone number is required.';
    } else if (!phoneRegex.test(trimmedPhone) || phoneDigits.length < 8) {
      errs.phone = 'Please enter a valid international phone number (e.g. +20 100 234 5678).';
    }

    if (!trimmedDept) {
      errs.department = 'Department is required.';
    } else if (trimmedDept.length < 2) {
      errs.department = 'Department must be at least 2 characters.';
    }

    if (!trimmedJob) {
      errs.jobTitle = 'Job title is required.';
    } else if (trimmedJob.length < 2) {
      errs.jobTitle = 'Job title must be at least 2 characters.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePersonalChange = (e) => {
    const { name, value } = e.target;
    setPersonalForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleStartEditing = () => {
    setPersonalForm({
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      department: profile.department,
      jobTitle: profile.jobTitle,
    });
    setErrors({});
    setIsEditingPersonal(true);
  };

  const handleCancelEditing = () => {
    setPersonalForm({
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      department: profile.department,
      jobTitle: profile.jobTitle,
    });
    setErrors({});
    setIsEditingPersonal(false);
  };

  const handleSavePersonal = (e) => {
    e.preventDefault();
    if (!validatePersonalForm()) return;

    const payload = {
      fullName: personalForm.fullName.trim(),
      email: personalForm.email.trim(),
      phone: personalForm.phone.trim(),
      department: personalForm.department.trim(),
      jobTitle: personalForm.jobTitle.trim(),
    };

    setPendingProfileUpdate(payload);
  };

  const handleConfirmPersonalUpdate = async () => {
    if (!pendingProfileUpdate || savingPersonal) return;
    setSavingPersonal(true);
    try {
      if (user?._id) {
        const updated = await usersApi.update(user._id, pendingProfileUpdate);
        updateUser(updated);
        if (onProfileUpdated) onProfileUpdated(updated);
        setProfile((prev) => ({ ...prev, ...buildProfileState(updated) }));
        notify('success', 'Personal information updated and saved.');
      } else {
        setProfile((prev) => ({ ...prev, ...pendingProfileUpdate }));
        notify('info', 'Personal information updated for current session.');
      }
      setPendingProfileUpdate(null);
      setIsEditingPersonal(false);
    } catch (error) {
      setPendingProfileUpdate(null);
      notify('error', error.message || 'Failed to save personal information.');
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleTriggerUpload = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const hasValidExtension = /\.(png|jpe?g|webp)$/i.test(file.name || '');

    if (!allowedTypes.includes(file.type.toLowerCase()) && !hasValidExtension) {
      notify('error', 'Invalid file format. Please upload a PNG, JPG, or WEBP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      notify('error', 'Image size exceeds the 5MB maximum limit. Please choose a smaller file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewImage(reader.result);
      setPreviewFileName(file.name);
    };
    reader.onerror = () => {
      notify('error', 'An error occurred while loading the image. Please try again.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleApplyImage = async () => {
    if (!previewImage) return;
    const selectedImage = previewImage;
    setSavingImage(true);

    if (user?._id) {
      try {
        const updated = await usersApi.update(user._id, { profilePicture: selectedImage });
        updateUser(updated);
        if (onProfileUpdated) onProfileUpdated(updated);
        setProfile((prev) => ({ ...prev, profilePicture: updated.profilePicture || selectedImage }));
        notify('success', 'Profile picture updated and saved.');
      } catch (error) {
        notify('error', error?.message || 'Failed to save profile picture.');
      } finally {
        setSavingImage(false);
      }
    } else {
      setProfile((prev) => ({ ...prev, profilePicture: selectedImage }));
      setSavingImage(false);
    }

    setPreviewImage(null);
    setPreviewFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCancelImage = () => {
    setPreviewImage(null);
    setPreviewFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveImage = async () => {
    if (user?._id) {
      try {
        const updated = await usersApi.update(user._id, { profilePicture: '' });
        updateUser(updated);
        if (onProfileUpdated) onProfileUpdated(updated);
        notify('success', 'Profile picture removed.');
      } catch {
        notify('info', 'Profile picture cleared for current session.');
      }
    } else {
      notify('success', 'Profile picture removed.');
    }

    setProfile((prev) => ({ ...prev, profilePicture: '' }));
    setPreviewImage(null);
    setPreviewFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="admin-profile-view">
      <section className="profile-header-card">
        <div className="profile-header-left">
          <div className="avatar-container">
            <div className="profile-avatar-wrapper">
              {profile.profilePicture ? (
                <img src={profile.profilePicture} alt={profile.fullName} className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-fallback">
                  <span>{getInitials(profile.fullName)}</span>
                </div>
              )}
            </div>
            <button
              type="button"
              className="avatar-upload-btn"
              title="Upload Profile Picture"
              aria-label="Upload profile picture"
              onClick={handleTriggerUpload}
            >
              <Camera size={16} aria-hidden="true" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              className="file-input-hidden"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageSelect}
            />
          </div>

          <div className="profile-header-info">
            <div className="profile-name-row">
              <h2 className="admin-name">{profile.fullName}</h2>
              <span className="status-badge status-badge-active">
                <span className="status-dot"></span>
                {profile.status}
              </span>
            </div>
            <p className="admin-email-text">{profile.email || 'No email configured'}</p>
            <div className="admin-badges-row">
              <span className="role-pill">{profile.role}</span>
              <span className="id-pill">ID: {profile.adminId}</span>
            </div>
          </div>
        </div>

        <div className="profile-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleTriggerUpload}
          >
            <Upload size={16} aria-hidden="true" />
            <span>Upload Picture</span>
          </button>
          {profile.profilePicture && (
            <button
              type="button"
              className="btn btn-cancel"
              onClick={handleRemoveImage}
            >
              Remove
            </button>
          )}
          {!isEditingPersonal && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleStartEditing}
            >
              <Edit3 size={16} aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>

        {previewImage && (
          <div className="photo-preview-card">
            <div className="photo-preview-details">
              <div className="preview-thumb-box">
                <img src={previewImage} alt="Preview" className="preview-thumb-img" />
              </div>
              <div>
                <h4 className="preview-meta-title">New Profile Picture Selected</h4>
                <p className="preview-meta-desc">
                  {previewFileName || 'Image preview'} &bull; Ready to apply
                </p>
              </div>
            </div>
            <div className="photo-preview-actions">
              <button
                type="button"
                className="btn btn-cancel btn-sm"
                onClick={handleCancelImage}
                disabled={savingImage}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleApplyImage}
                disabled={savingImage}
              >
                <Check size={14} aria-hidden="true" />
                <span>{savingImage ? 'Applying...' : 'Apply Picture'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="profile-content-grid">
        <section className="profile-card personal-info-card">
          <div className="card-header-bar">
            <div className="card-title-group">
              <div className="card-icon-box">
                <User size={18} aria-hidden="true" />
              </div>
              <div>
                <h3 className="card-title">Personal Information</h3>
                <p className="card-subtitle">Manage your personal and institutional contact credentials</p>
              </div>
            </div>
            {!isEditingPersonal && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleStartEditing}
              >
                <Edit3 size={14} aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}
          </div>

          {isEditingPersonal ? (
            <form onSubmit={handleSavePersonal} noValidate>
              <div className="form-inputs-grid">
                <div className="input-field-group">
                  <label className="field-label" htmlFor="fullName">
                    Full Name <span className="field-required">*</span>
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    className={`form-input ${errors.fullName ? 'form-input-error' : ''}`}
                    value={personalForm.fullName}
                    onChange={handlePersonalChange}
                    aria-invalid={!!errors.fullName}
                    aria-describedby={errors.fullName ? 'fullName-error' : undefined}
                  />
                  {errors.fullName && (
                    <span id="fullName-error" className="form-error-msg">
                      {errors.fullName}
                    </span>
                  )}
                </div>

                <div className="input-field-group">
                  <label className="field-label" htmlFor="email">
                    Email Address <span className="field-required">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                    value={personalForm.email}
                    onChange={handlePersonalChange}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                  />
                  {errors.email && (
                    <span id="email-error" className="form-error-msg">
                      {errors.email}
                    </span>
                  )}
                </div>

                <div className="input-field-group">
                  <label className="field-label" htmlFor="phone">
                    Phone Number <span className="field-required">*</span>
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="text"
                    className={`form-input ${errors.phone ? 'form-input-error' : ''}`}
                    value={personalForm.phone}
                    onChange={handlePersonalChange}
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? 'phone-error' : undefined}
                  />
                  {errors.phone && (
                    <span id="phone-error" className="form-error-msg">
                      {errors.phone}
                    </span>
                  )}
                </div>

                <div className="input-field-group">
                  <label className="field-label" htmlFor="department">
                    Department <span className="field-required">*</span>
                  </label>
                  <input
                    id="department"
                    name="department"
                    type="text"
                    className={`form-input ${errors.department ? 'form-input-error' : ''}`}
                    value={personalForm.department}
                    onChange={handlePersonalChange}
                    aria-invalid={!!errors.department}
                    aria-describedby={errors.department ? 'department-error' : undefined}
                  />
                  {errors.department && (
                    <span id="department-error" className="form-error-msg">
                      {errors.department}
                    </span>
                  )}
                </div>

                <div className="input-field-group info-field-full">
                  <label className="field-label" htmlFor="jobTitle">
                    Job Title <span className="field-required">*</span>
                  </label>
                  <input
                    id="jobTitle"
                    name="jobTitle"
                    type="text"
                    className={`form-input ${errors.jobTitle ? 'form-input-error' : ''}`}
                    value={personalForm.jobTitle}
                    onChange={handlePersonalChange}
                    aria-invalid={!!errors.jobTitle}
                    aria-describedby={errors.jobTitle ? 'jobTitle-error' : undefined}
                  />
                  {errors.jobTitle && (
                    <span id="jobTitle-error" className="form-error-msg">
                      {errors.jobTitle}
                    </span>
                  )}
                </div>
              </div>

              <div className="card-actions-bar">
                <button
                  type="button"
                  className="btn btn-cancel"
                  onClick={handleCancelEditing}
                  disabled={savingPersonal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingPersonal}
                >
                  <Check size={16} aria-hidden="true" />
                  <span>{savingPersonal ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="info-display-grid">
              <div className="info-field-item">
                <span className="info-label">Full Name</span>
                <div className="info-value">{profile.fullName}</div>
              </div>
              <div className="info-field-item">
                <span className="info-label">Email Address</span>
                <div className="info-value">{profile.email || 'Not provided'}</div>
              </div>
              <div className="info-field-item">
                <span className="info-label">Phone Number</span>
                <div className="info-value">{profile.phone || 'Not provided'}</div>
              </div>
              <div className="info-field-item">
                <span className="info-label">Department</span>
                <div className="info-value">{profile.department || 'Not provided'}</div>
              </div>
              <div className="info-field-item info-field-full">
                <span className="info-label">Job Title</span>
                <div className="info-value">{profile.jobTitle || 'Not provided'}</div>
              </div>
            </div>
          )}
        </section>

        <section className="profile-card account-info-card">
          <div className="card-header-bar">
            <div className="card-title-group">
              <div className="card-icon-box">
                <Lock size={18} aria-hidden="true" />
              </div>
              <div>
                <h3 className="card-title">Account Information</h3>
                <p className="card-subtitle">System credentials and access rights</p>
              </div>
            </div>
          </div>

          <div className="account-details-list">
            <div className="account-detail-item">
              <div className="detail-meta">
                <span className="detail-key">Account Role</span>
                <span className="role-tag-gold">{profile.role}</span>
              </div>
            </div>
            <div className="account-detail-item">
              <div className="detail-meta">
                <span className="detail-key">Account Status</span>
                <span className="status-badge status-badge-active">
                  <span className="status-dot"></span>
                  {profile.status}
                </span>
              </div>
            </div>
            <div className="account-detail-item">
              <div className="detail-meta">
                <span className="detail-key">Admin Identifier</span>
                <span className="detail-code">{profile.adminId}</span>
              </div>
            </div>
            <div className="account-detail-item">
              <div className="detail-meta">
                <span className="detail-key">Account Creation Date</span>
                <span className="detail-value">{profile.accountCreated}</span>
              </div>
            </div>
            <div className="account-detail-item">
              <div className="detail-meta">
                <span className="detail-key">Last System Access</span>
                <span className="detail-value">{profile.lastLogin}</span>
              </div>
            </div>
            <div className="account-detail-item">
              <div className="detail-meta">
                <span className="detail-key">System Scope</span>
                <span className="detail-value">{profile.accessScope}</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <ConfirmationModal
        open={Boolean(pendingProfileUpdate)}
        title="Confirm Your Changes"
        description={
          pendingProfileUpdate
            ? `Save the updated information for ${pendingProfileUpdate.fullName}?`
            : ''
        }
        confirmLabel="Confirm & Save"
        cancelLabel="Go Back"
        variant="primary"
        loading={savingPersonal}
        loadingLabel="Saving..."
        onConfirm={handleConfirmPersonalUpdate}
        onCancel={() => {
          if (!savingPersonal) setPendingProfileUpdate(null);
        }}
      />
    </div>
  );
}
