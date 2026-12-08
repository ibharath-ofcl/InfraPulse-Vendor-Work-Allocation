import React, { useState } from 'react';
import { Shield, Upload, UserPlus, CheckCircle2 } from 'lucide-react';
import { DocumentType, VerificationMethod } from '../../../types/workertrust';
import { VendorResponse } from '../../../types/vendor';
import { workertrustService } from '../../../services/workertrustService';
import { CustomSelect } from '../../../components/common/CustomSelect';

interface WorkerRegistrationPanelProps {
  isVendor: boolean;
  vendors: VendorResponse[];
  onRegistered: (msg: string) => void;
  onError: (msg: string) => void;
}

export const WorkerRegistrationPanel: React.FC<WorkerRegistrationPanelProps> = ({
  isVendor,
  vendors,
  onRegistered,
  onError,
}) => {
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [jobRole, setJobRole] = useState('GENERAL_WORKER');
  const [vendorId, setVendorId] = useState('');
  const [addressSummary, setAddressSummary] = useState('');
  const [experienceYears, setExperienceYears] = useState('2');
  const [qualifications, setQualifications] = useState('');
  const [safetyTrainingDetails, setSafetyTrainingDetails] = useState('');
  const [skillsExperience, setSkillsExperience] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [verificationMethod, setVerificationMethod] = useState<VerificationMethod>('OFFLINE_UIDAI_XML_CONSENT');
  const [verificationReference, setVerificationReference] = useState('');
  const [consentGranted, setConsentGranted] = useState(false);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<DocumentType>('GOVT_ID_OFFLINE_VERIFY');
  const [supportingDocFile, setSupportingDocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentGranted) {
      onError('Explicit informed privacy consent must be acknowledged before registering a worker.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await workertrustService.registerWorker({
        fullName: fullName.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        jobRole,
        vendorId: vendorId || undefined,
        addressSummary: addressSummary.trim() || undefined,
        experienceYears: Number(experienceYears) || 0,
        qualifications: qualifications.trim() || undefined,
        safetyTrainingDetails: safetyTrainingDetails.trim() || undefined,
        skillsExperience: skillsExperience.trim() || undefined,
        emergencyContactName: emergencyContactName.trim() || undefined,
        emergencyContactPhone: emergencyContactPhone.trim() || undefined,
        consentGranted,
        verificationMethod,
        verificationReference: verificationReference.trim() || undefined,
      });

      if (photoFile) {
        await workertrustService.uploadPhoto(created.id, photoFile);
      }
      if (supportingDocFile) {
        await workertrustService.uploadDocumentFile(created.id, docType, supportingDocFile);
      }

      setFullName('');
      setMobileNumber('');
      setEmail('');
      setDateOfBirth('');
      setAddressSummary('');
      setQualifications('');
      setSafetyTrainingDetails('');
      setSkillsExperience('');
      setEmergencyContactName('');
      setEmergencyContactPhone('');
      setVerificationReference('');
      setPhotoFile(null);
      setSupportingDocFile(null);
      setConsentGranted(false);

      onRegistered(
        `Worker registered cleanly with internal ID ${created.workerCode}. Profile and uploaded documents routed for manual verification & PM approval.`,
      );
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { message?: string } } };
      onError(ex.response?.data?.message || 'Worker registration failed. Verify fields and duplicate phone checks.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-surface-card p-6 sm:p-8 rounded-2xl border border-surface-border shadow-card">
      <div className="border-b border-surface-border pb-4 mb-6">
        <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-blue-600" />
          Infrastructure Worker Registration
        </h2>
        <p className="text-xs text-ink-muted mt-1">
          Collects only minimum required worksite particulars. Generates unique internal Worker ID (<code className="font-mono">INF-WRK-YYYY-XXXXXX</code>) — Aadhaar/PAN are never used as primary keys.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Full Legal Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Primary Mobile Number *</label>
            <input
              type="text"
              required
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="+91 98450 XXXXX"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Email Address (Optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="worker@contractor.in"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Date of Birth (Eligibility Only)</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Experience (Years)</label>
            <input
              type="number"
              min={0}
              max={60}
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Primary Trade / Occupation *</label>
            <CustomSelect
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            >
              <option value="GENERAL_WORKER">General Construction Worker</option>
              <option value="MASON">Mason &amp; Paving Specialist</option>
              <option value="ELECTRICIAN">Certified Electrician</option>
              <option value="EXCAVATOR_OPERATOR">Excavator / Trenching Operator</option>
              <option value="HEAVY_EQUIPMENT_DRIVER">Heavy Equipment Driver</option>
              <option value="WELDER">Structural Welder</option>
              <option value="SAFETY_MARSHAL">Site Safety Marshal</option>
              <option value="FOREMAN">Site Foreman</option>
            </CustomSelect>
          </div>

          {!isVendor ? (
            <div>
              <label className="block text-xs font-bold text-ink-primary mb-1">Associated Contractor / Vendor</label>
              <CustomSelect
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
              >
                <option value="">Default Authorized Vendor...</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.companyName} ({v.vendorCode})
                  </option>
                ))}
              </CustomSelect>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-ink-primary mb-1">Associated Vendor Scope</label>
              <div className="text-xs rounded-lg border border-surface-border bg-surface-hover/50 text-ink-secondary p-2.5">
                Automatically bound to your authenticated Vendor organization
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-ink-primary mb-1">Limited Residence Locality (City / Ward / PIN only)</label>
          <input
            type="text"
            value={addressSummary}
            onChange={(e) => setAddressSummary(e.target.value)}
            placeholder="e.g. Ward 14, Indiranagar, Bengaluru 560038"
            className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Qualifications &amp; Trade Accreditations</label>
            <input
              type="text"
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
              placeholder="e.g. ITI Electrical Wireman, HMV License"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Safety Training Summary</label>
            <input
              type="text"
              value={safetyTrainingDetails}
              onChange={(e) => setSafetyTrainingDetails(e.target.value)}
              placeholder="e.g. NSC Trenching & PPE Induction Completed"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-ink-primary mb-1">Skills &amp; Field Experience Summary</label>
          <textarea
            rows={2}
            value={skillsExperience}
            onChange={(e) => setSkillsExperience(e.target.value)}
            placeholder="Describe civil excavation, fiber conduit laying, heavy equipment, or asphalt surfacing experience..."
            className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
          />
        </div>

        {/* Emergency Contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Emergency Contact Person</label>
            <input
              type="text"
              value={emergencyContactName}
              onChange={(e) => setEmergencyContactName(e.target.value)}
              placeholder="Next of Kin / Supervisor"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-primary mb-1">Emergency Contact Mobile</label>
            <input
              type="text"
              value={emergencyContactPhone}
              onChange={(e) => setEmergencyContactPhone(e.target.value)}
              placeholder="+91 98450 XXXXX"
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>
        </div>

        {/* Profile Photo & Verification Proof Files */}
        <div className="p-4 rounded-xl border border-surface-border bg-surface-hover/40 space-y-3">
          <div className="text-xs font-bold text-ink-primary flex items-center gap-2">
            <Upload className="w-4 h-4 text-blue-600" />
            Profile Photograph &amp; Supporting Document Upload (Stored in Encrypted Vault)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Worker Photograph (JPEG / PNG / WebP)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="w-full text-[11px] text-ink-secondary file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Document Type &amp; File (PDF / Image)</label>
              <div className="flex gap-1.5">
                <CustomSelect
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocumentType)}
                  className="text-[11px] rounded-lg border border-surface-border bg-surface-card text-ink-primary px-2"
                >
                  <option value="GOVT_ID_OFFLINE_VERIFY">Govt ID Proof</option>
                  <option value="SAFETY_TRAINING_RECORD">Safety Training</option>
                  <option value="SKILL_CERTIFICATE">Skill Cert</option>
                  <option value="MEDICAL_FITNESS">Medical Fitness</option>
                </CustomSelect>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setSupportingDocFile(e.target.files?.[0] || null)}
                  className="w-full text-[11px] text-ink-secondary file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-surface-card file:text-ink-primary"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Consent-Based Identity Verification */}
        <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-3">
          <div className="text-xs font-bold text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-blue-600" />
            Identity Verification (Masked Reference &bull; Manual Document Review)
          </div>
          <p className="text-[11px] text-ink-secondary leading-relaxed">
            Purpose: Identity &amp; eligibility verification for worksite safety clearance. External UIDAI/PAN APIs are not invoked; uploaded proofs go to authorized manual review, and only masked last-4 references appear in responses.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Verification Document Method</label>
              <CustomSelect
                value={verificationMethod}
                onChange={(e) => setVerificationMethod(e.target.value as VerificationMethod)}
                className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
              >
                <option value="OFFLINE_UIDAI_XML_CONSENT">Aadhaar Offline Verification (Where Permitted)</option>
                <option value="MANUAL_REVIEW">Manual Govt Photo ID Inspection</option>
                <option value="DRIVING_LICENSE">Driving License (Manual Review)</option>
                <option value="VOTER_ID">Voter ID (Manual Review)</option>
                <option value="PASSPORT">Passport (Manual Review)</option>
                <option value="PAN_TAX_VERIFICATION">PAN Verification (Tax/Payment Use Only)</option>
                <option value="POLICE_CLEARANCE_CERT">Official Background Clearance</option>
              </CustomSelect>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Verification Ref / Masked ID</label>
              <input
                type="text"
                value={verificationReference}
                onChange={(e) => setVerificationReference(e.target.value)}
                placeholder="e.g. DL-KA01-9921 (last 4 masked)"
                className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
              />
            </div>
          </div>
        </div>

        {/* Informed Consent Checkbox */}
        <label className="p-3.5 bg-surface-hover/50 rounded-xl border border-surface-border flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={consentGranted}
            onChange={(e) => setConsentGranted(e.target.checked)}
            className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
          />
          <span className="text-xs text-ink-secondary leading-normal">
            I confirm informed consent was obtained from the worker after explaining why identity, safety training, and qualification data are collected for infrastructure site eligibility (DPDP Act compliant; no raw Aadhaar or bank transactions stored).
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting || !consentGranted}
          className="w-full py-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs rounded-xl shadow-[0_2px_8px_rgba(37,99,235,0.25)] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting ? 'Registering Worker...' : 'Register Worker & Submit to Verification Queue'}
        </button>
      </form>
    </div>
  );
};
