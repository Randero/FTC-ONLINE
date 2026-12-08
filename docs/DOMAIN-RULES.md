# Business rules to port (with tests) before any screen uses them

Each rule is written as a **pure function** in `src/lib/domain/<area>/` with unit tests that reproduce the PHP system's behaviour.
The PHP source is the specification (git tag `local-php-v1`, repository `FTC`, paths below). Read the PHP code and its tests first; port the behaviour, not the syntax.

| # | Rule | PHP source | Port to |
| --- | --- | --- | --- |
| 1 | **Vital-sign ranges by age**: 16 normal ranges (`supabase/seed/normal_ranges.json`), editable in settings; a reading outside its range is flagged; weight, height and BMI | `app/Services/VitalsService.php` | `domain/vitals` |
| 2 | **Prescription safety**: allergy match with the alias map (penicillin family etc.), duplicate drug-class warning, mg/kg dose check against the student's weight, severity levels, override reason recorded | `app/Services/PrescriptionSafety.php`, `app/Models/Prescription*.php` | `domain/prescribing` |
| 3 | **Stock**: first-expiry-first-out dispensing; expired and quarantined batches are never dispensed; expiry alerts at 90/60/30 days; low-stock; adjustments; stock-take variance; requisition approval | `app/Services/StockService.php`, `app/Services/AlertService.php` | `domain/stock` |
| 4 | **Clinical notes are append-only**: a correction creates a new note and marks the old one superseded; doctor review and countersign | `app/Models/ClinicalNote.php`, `app/Http/Controllers/Clinic/ConsultationController.php` | `domain/consultation` |
| 5 | **Restricted visits** (counselling, reproductive health): only staff named in privacy settings can open them, not even the super admin | `app/Http/Controllers/Clinic/VisitController.php` (`guardRestricted`), `user_restricted_access` | `lib/auth` |
| 6 | **Numbering**: clinic numbers, visit, prescription, laboratory, excuse slip, incident, referral, emergency numbers with prefixes and years; gap-free and race-safe | `app/Support/Sequence.php`, settings `prefix_clinic_no` | `domain/numbering` (a Postgres function using `sequences`) |
| 7 | **Visit queue order**: emergency, urgent, routine; longest wait first; frequent-visitor flag (visits per term); follow-up reminders | `VisitController`, settings `frequent_visit_threshold`, `followup_grace_days` | `domain/queue` |
| 8 | **Sign-in security**: lock-out after N failed attempts for M minutes; idle timeout; forced password change; password strength (10+ chars, mixed case, number, symbol); suspended accounts | `LoginController`, `ClinicAccess`, `AccountController`, settings | `lib/auth` |
| 9 | **Audit trail**: every view, change, print and export is recorded (user, record, patient, computer); the table is append-only; passive routes do not extend the session | `app/Support/Audit.php`, `AuditLog` | `lib/audit` |
| 10 | **Document verification**: fingerprint, 12-character code, masked subject (initials only), reuse of the code for the same content, withdraw and restore | `app/Support/Verification.php`, `VerifyController` | `domain/verification` |
| 11 | **Laboratory**: result flags (low, high, abnormal) from the normal range or the normal answer; the request completes when every test has a result; cancelled and completed states | `app/Models/LabTest.php`, `LabRequest.php`, `LabController` | `domain/laboratory` |
| 12 | **Reports** (11): the same figures, filters (date, term, class, gender, hostel), anonymised sections for roles without detailed access | `app/Services/ReportService.php` | `domain/reports` |
| 13 | **Promotion, import, archive**: class promotion with graduation, Excel/CSV import with validation and preview, archive instead of delete, retention review | `PromotionController`, `ImportController`, `PatientController` | `domain/patients` |
| 14 | **Medical alert**: severe allergies and serious conditions raise the red banner on every screen with a patient | `app/Models/Patient.php` (`has_alert`) | `domain/patients` |
| 15 | **Sick bay**: bed occupancy, long-stay alert, observations with trends, medication rounds, supervised medication | `SickBay\*`, `MedicationController` | `domain/sickbay` |
| 16 | **Settings and defaults** | `config/clinic.php`, `docs/parity/settings-defaults.json` | `domain/settings` |

Reference data lives in `supabase/seed/*.json` (exported from the PHP system): 112 diagnoses (ICD-10), 34 complaints, 8 vaccines, 4 hospitals, 16 normal ranges, 7 emergency protocols, 28 laboratory tests, 96 drugs, 13 dosing templates, wards and beds, first-aid kits, classes and arms.
