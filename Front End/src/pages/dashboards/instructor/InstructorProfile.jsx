import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Upload, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { usersApi, coursesApi } from '../../../services/api';
import { INSTRUCTOR_PROFILE } from './instructorData';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_PAYLOAD_CHARS = 85000;

function prepareUploadDataUrl(dataUrl) {
  if (dataUrl.length <= MAX_PAYLOAD_CHARS) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 320;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Image processing is not supported in this browser.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const qualities = [0.82, 0.65, 0.48, 0.32];
      for (const q of qualities) {
        const compressed = canvas.toDataURL('image/jpeg', q);
        if (compressed.length <= MAX_PAYLOAD_CHARS) {
          resolve(compressed);
          return;
        }
      }
      reject(new Error('Image exceeds the upload size limit even after optimization. Please choose a smaller image.'));
    };
    img.onerror = () => reject(new Error('Could not process the selected image.'));
    img.src = dataUrl;
  });
}

function mapUserToInstructorProfile(user, courseStats = null) {
  return {
    ...INSTRUCTOR_PROFILE,
    name: user?.fullName || INSTRUCTOR_PROFILE.name,
    email: user?.email || INSTRUCTOR_PROFILE.email,
    staffId: user?.universityId || INSTRUCTOR_PROFILE.staffId,
    department: user?.department || INSTRUCTOR_PROFILE.department,
    title: user?.jobTitle || INSTRUCTOR_PROFILE.title,
    phone: user?.phone || INSTRUCTOR_PROFILE.phone,
    officeHours: user?.officeHours || INSTRUCTOR_PROFILE.officeHours,
    office: user?.officeLocation || INSTRUCTOR_PROFILE.office,
    researchFocus: user?.researchFocus || INSTRUCTOR_PROFILE.researchFocus,
    coursesTaughtCount: courseStats ? courseStats.count : INSTRUCTOR_PROFILE.coursesTaughtCount,
    totalStudentsTaught: courseStats ? courseStats.students : INSTRUCTOR_PROFILE.totalStudentsTaught,
  };
}

export default function InstructorProfile({ onProfileUpdated }) {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef(null);
  const [profile, setProfile] = useState(() => mapUserToInstructorProfile(user));
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(() => mapUserToInstructorProfile(user));
  const [successToast, setSuccessToast] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    let active = true;
    const loadFresh = async () => {
      try {
        const [freshUser, dbCourses, dbUsers] = await Promise.all([
          user?._id ? usersApi.getById(user._id) : Promise.resolve(null),
          coursesApi.getAll().catch(() => []),
          usersApi.getAll().catch(() => []),
        ]);
        if (!active) return;
        const realStudentsCount = Array.isArray(dbUsers)
          ? dbUsers.filter((u) => u.role === 'student').length
          : 0;
        const courseStats = Array.isArray(dbCourses)
          ? {
              count: dbCourses.length,
              students: realStudentsCount,
            }
          : null;
        const targetUser = freshUser || user;
        if (freshUser) {
          updateUser(freshUser);
        }
        const nextProfile = mapUserToInstructorProfile(targetUser, courseStats);
        setProfile(nextProfile);
        setFormData(nextProfile);
      } catch {
        return;
      }
    };
    loadFresh();
    return () => {
      active = false;
    };
  }, [user?._id]);

  const savedPicture = user?.profilePicture || '';
  const displayedPicture = previewUrl || savedPicture;
  const initials = (profile.name || 'MH')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setUploadError('');
    setUploadSuccess('');

    if (!file) return;

    const hasValidType = ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase());
    const hasValidExt = ALLOWED_IMAGE_EXT.test(file.name);
    if (!hasValidType || !hasValidExt) {
      setUploadError('Invalid file format. Please select a JPG, JPEG, PNG, or WEBP image.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Image size must be 2 MB or less. Please choose a smaller file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const result = loadEvent.target?.result;
      if (typeof result === 'string') {
        setSelectedFile(file);
        setPreviewUrl(result);
      } else {
        setUploadError('Could not read the selected image file.');
      }
    };
    reader.onerror = () => {
      setUploadError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleCancelPreview = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setUploadError('');
  };

  const handleUploadPhoto = async () => {
    if (!previewUrl || isUploading) return;
    if (!user?._id) {
      setUploadError('Unable to save: no authenticated instructor account found.');
      return;
    }

    setIsUploading(true);
    setUploadError('');
    setUploadSuccess('');

    try {
      const payloadUrl = await prepareUploadDataUrl(previewUrl);
      const updatedUser = await usersApi.update(user._id, { profilePicture: payloadUrl });
      updateUser(updatedUser);
      setSelectedFile(null);
      setPreviewUrl('');
      setUploadSuccess('Profile picture saved successfully.');
    } catch (err) {
      setUploadError(err.message || 'Failed to upload profile picture. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError('');
    try {
      if (user?._id) {
        const updated = await usersApi.update(user._id, {
          fullName: formData.name.trim(),
          jobTitle: formData.title.trim(),
          phone: formData.phone.trim(),
          officeHours: formData.officeHours.trim(),
          officeLocation: formData.office.trim(),
          researchFocus: formData.researchFocus.trim(),
        });
        updateUser(updated);
      }
      setProfile(formData);
      setIsEditing(false);
      setSuccessToast(true);
      if (onProfileUpdated) onProfileUpdated(formData);
      setTimeout(() => setSuccessToast(false), 3500);
    } catch (err) {
      setSaveError(err.message || 'Failed to save faculty profile changes.');
    }
  };

  return (
    <div className="instructor-subview-container">
      <div className="subview-header-row">
        <div>
          <span className="subview-pretag">FACULTY IDENTITY &amp; CREDENTIALS</span>
          <h2 className="subview-title-serif">My Profile</h2>
          <p className="subview-description">
            Your official faculty identification, office hours, departmental contact details, and academic profile.
          </p>
        </div>

        <div className="subview-header-actions">
          <button
            type="button"
            className="btn-primary-wine"
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? 'Cancel Editing' : '✏️ Edit Profile Info'}
          </button>
        </div>
      </div>

      {successToast && (
        <div className="profile-toast-success">
          <span className="toast-icon">✓</span>
          <span>Faculty profile credentials updated successfully!</span>
        </div>
      )}

      <div className="faculty-digital-id-card-wrapper">
        <div className="faculty-id-card">
          <div className="faculty-id-header">
            <div className="faculty-cu-crest">
              <div className="cu-shield-badge">CU</div>
              <div>
                <span className="crest-univ">CAIRO UNIVERSITY</span>
                <span className="crest-faculty">FACULTY OF SCIENCE</span>
                <span className="crest-heritage">100 YEARS &bull; EST. 1925</span>
              </div>
            </div>

            <div className="faculty-card-chip">
              <span className="faculty-staff-stamp">STAFF ID</span>
            </div>
          </div>

          <div className="faculty-id-body">
            <div className="faculty-photo-frame">
              <div className="faculty-avatar-circle">
                {displayedPicture ? (
                  <img src={displayedPicture} alt={profile.name} className="faculty-avatar-img" />
                ) : (
                  <span>{initials || 'IN'}</span>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="Select instructor profile picture"
                onChange={handleFileSelect}
              />
              <div className="profile-upload-controls">
                <button
                  type="button"
                  className="button button-secondary button-small"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {previewUrl ? <RefreshCw size={14} /> : <Camera size={14} />}
                  {previewUrl ? 'Replace Image' : 'Upload Image'}
                </button>
                {previewUrl && (
                  <>
                    <button
                      type="button"
                      className="button button-primary button-small"
                      disabled={isUploading}
                      onClick={handleUploadPhoto}
                    >
                      <Upload size={14} />
                      {isUploading ? 'Uploading...' : 'Save Photo'}
                    </button>
                    <button
                      type="button"
                      className="button button-quiet button-small"
                      disabled={isUploading}
                      onClick={handleCancelPreview}
                    >
                      <X size={14} /> Cancel
                    </button>
                  </>
                )}
              </div>
              {selectedFile && (
                <p className="profile-upload-hint">
                  Preview: {selectedFile.name}
                </p>
              )}
              {uploadError && (
                <p className="profile-upload-status profile-upload-error" role="alert">
                  {uploadError}
                </p>
              )}
              {uploadSuccess && (
                <p className="profile-upload-status profile-upload-success" role="status">
                  {uploadSuccess}
                </p>
              )}
              <span className="verified-faculty-pill">ACCREDITED FACULTY</span>
            </div>

            <div className="faculty-info-column">
              <h3 className="faculty-name-serif">{profile.name}</h3>
              <p className="faculty-rank-text">{profile.title}</p>

              <div className="faculty-specs-grid">
                <div className="spec-item">
                  <span className="spec-lbl">STAFF ID</span>
                  <span className="spec-val font-mono">{profile.staffId}</span>
                </div>
                <div className="spec-item">
                  <span className="spec-lbl">DEPARTMENT</span>
                  <span className="spec-val">{profile.department}</span>
                </div>
                <div className="spec-item">
                  <span className="spec-lbl">OFFICIAL EMAIL</span>
                  <span className="spec-val font-mono">{profile.email}</span>
                </div>
                <div className="spec-item">
                  <span className="spec-lbl">CAMPUS OFFICE</span>
                  <span className="spec-val">{profile.office}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="faculty-id-footer">
            <div className="faculty-barcode-container">
              {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 3, 1, 2, 4, 1, 3, 1, 2, 4, 2].map((w, i) => (
                <span
                  key={i}
                  style={{
                    display: 'inline-block',
                    width: `${w * 2.2}px`,
                    height: '22px',
                    backgroundColor: '#1F191B',
                    marginRight: '2px',
                  }}
                />
              ))}
            </div>
            <span className="barcode-code font-mono">* {profile.staffId} &bull; CAIRO-SCIENCE *</span>
          </div>
        </div>
      </div>

      {isEditing ? (
        <div className="profile-edit-card">
          <h3 className="card-title-serif">Update Faculty Information</h3>
          <p className="section-hint-text">
            Update your public office hours, direct telephone number, or research biography shown to enrolled students.
          </p>

          <form onSubmit={handleSave} className="profile-form-grid">
            {saveError && <p className="live-checkin-note">{saveError}</p>}
            <div className="modal-field-group">
              <label className="modal-label">FULL NAME</label>
              <input
                type="text"
                className="modal-input"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                required
              />
            </div>

            <div className="modal-field-group">
              <label className="modal-label">ACADEMIC TITLE</label>
              <input
                type="text"
                className="modal-input"
                value={formData.title}
                onChange={(e) => handleChange('title', e.target.value)}
              />
            </div>

            <div className="modal-field-group">
              <label className="modal-label">OFFICE HOURS</label>
              <input
                type="text"
                className="modal-input"
                value={formData.officeHours}
                onChange={(e) => handleChange('officeHours', e.target.value)}
                required
              />
            </div>

            <div className="modal-field-group">
              <label className="modal-label">CAMPUS OFFICE LOCATION</label>
              <input
                type="text"
                className="modal-input"
                value={formData.office}
                onChange={(e) => handleChange('office', e.target.value)}
                required
              />
            </div>

            <div className="modal-field-group">
              <label className="modal-label">TELEPHONE / EXTENSION</label>
              <input
                type="text"
                className="modal-input"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
              />
            </div>

            <div className="modal-field-group">
              <label className="modal-label">RESEARCH SPECIALIZATION</label>
              <input
                type="text"
                className="modal-input"
                value={formData.researchFocus}
                onChange={(e) => handleChange('researchFocus', e.target.value)}
              />
            </div>

            <div className="profile-form-actions">
              <button
                type="button"
                className="btn-secondary-cream"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary-wine">
                Save Changes &rarr;
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="overview-split-layout" style={{ marginTop: '2rem' }}>
          <div className="overview-column-card">
            <div className="column-card-header">
              <div className="header-title-group">
                <span className="header-sublabel">OFFICE &amp; ADVISING</span>
                <h3 className="card-title-serif">Office Hours &amp; Location</h3>
              </div>
            </div>

            <div className="profile-info-rows">
              <div className="p-info-row">
                <span className="p-lbl">Office Hours:</span>
                <span className="p-val font-semibold">{profile.officeHours}</span>
              </div>
              <div className="p-info-row">
                <span className="p-lbl">Location:</span>
                <span className="p-val">{profile.office}</span>
              </div>
              <div className="p-info-row">
                <span className="p-lbl">Faculty Extension:</span>
                <span className="p-val font-mono">{profile.phone}</span>
              </div>
              <div className="p-info-row">
                <span className="p-lbl">Academic Rank:</span>
                <span className="p-val">{profile.academicRank}</span>
              </div>
            </div>
          </div>

          <div className="overview-column-card">
            <div className="column-card-header">
              <div className="header-title-group">
                <span className="header-sublabel">RESEARCH &amp; INSTRUCTION</span>
                <h3 className="card-title-serif">Instruction Summary</h3>
              </div>
            </div>

            <div className="profile-info-rows">
              <div className="p-info-row">
                <span className="p-lbl">Courses Taught:</span>
                <span className="p-val font-semibold">{profile.coursesTaughtCount} Subjects (Fall 2026)</span>
              </div>
              <div className="p-info-row">
                <span className="p-lbl">Total Students:</span>
                <span className="p-val font-semibold">{profile.totalStudentsTaught} Students Enrolled</span>
              </div>
              <div className="p-info-row">
                <span className="p-lbl">Research Focus:</span>
                <span className="p-val">{profile.researchFocus}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
