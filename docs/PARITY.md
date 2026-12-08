# Parity checklist: PHP system to TypeScript system

The PHP system (git tag `local-php-v1` in the FTC repository) is the specification. Every route below must exist in the new system with the same behaviour, permissions and rules, and a test proving it. Tick a line only when the page, its rules and its tests are done.

**238 routes in 13 modules.** Source of truth: `docs/parity/routes.json`, `permissions.json`, `lists.json`, `settings-defaults.json`.

| Module | Routes | Done |
| --- | ---: | ---: |
| Auth | 6 | 0 |
| Dashboard | 6 | 0 |
| Patients | 33 | 0 |
| Clinic | 35 | 0 |
| Laboratory | 8 | 0 |
| Pharmacy | 53 | 0 |
| SickBay | 13 | 0 |
| Referral | 10 | 0 |
| Emergency | 13 | 0 |
| Immunisation | 10 | 0 |
| Reports | 3 | 0 |
| Admin | 42 | 0 |
| Verify and media | 6 | 0 |

## Auth

Sign in, sign out, account and password

- [ ] `GET /login`  (create, public or signed-in)
- [ ] `POST /login`  (store, public or signed-in)
- [ ] `POST /logout`  (destroy, public or signed-in)
- [ ] `GET /account`  (edit, public or signed-in)
- [ ] `PUT /account`  (updateProfile, public or signed-in)
- [ ] `PUT /account/password`  (updatePassword, public or signed-in)

## Dashboard

Role dashboards, search, alerts bell, notices

- [ ] `GET /dashboard`  (index, any signed-in user)
- [ ] `GET /search`  (global, any signed-in user)
- [ ] `GET /lookup/patients`  (patients, any signed-in user)
- [ ] `GET /alerts`  (alerts, any signed-in user)
- [ ] `POST /ping`  (ping, any signed-in user)
- [ ] `GET /notices`  (index, notices.view)

## Patients

Student records, guardians, consents, documents, import, promotion, card and report

- [ ] `GET /patients/import`  (create, patients.import)
- [ ] `GET /patients/import/template`  (template, patients.import)
- [ ] `POST /patients/import/preview`  (preview, patients.import)
- [ ] `POST /patients/import`  (store, patients.import)
- [ ] `GET /patients/promotion`  (create, patients.promote)
- [ ] `POST /patients/promotion`  (store, patients.promote)
- [ ] `GET /patients`  (index, patients.view)
- [ ] `GET /patients/create`  (create, patients.create)
- [ ] `POST /patients`  (store, patients.create)
- [ ] `GET /patients/{patient}`  (show, patients.view)
- [ ] `GET /patients/{patient}/edit`  (edit, patients.update)
- [ ] `PUT /patients/{patient}`  (update, patients.update)
- [ ] `POST /patients/{patient}/photo`  (photo, patients.update)
- [ ] `POST /patients/{patient}/archive`  (archive, patients.archive)
- [ ] `POST /patients/{patient}/restore`  (restore, patients.archive)
- [ ] `GET /patients/{patient}/card`  (card, patients.medical)
- [ ] `GET /patients/{patient}/report`  (report, patients.medical)
- [ ] `PUT /patients/{patient}/medical`  (medical, patients.medical_edit)
- [ ] `POST /patients/{patient}/guardians`  (storeGuardian, patients.update)
- [ ] `PUT /patients/guardians/{guardian}`  (updateGuardian, patients.update)
- [ ] `DELETE /patients/guardians/{guardian}`  (destroyGuardian, patients.update)
- [ ] `POST /patients/{patient}/allergies`  (storeAllergy, patients.medical_edit)
- [ ] `PUT /patients/allergies/{allergy}`  (updateAllergy, patients.medical_edit)
- [ ] `DELETE /patients/allergies/{allergy}`  (destroyAllergy, patients.medical_edit)
- [ ] `POST /patients/{patient}/conditions`  (storeCondition, patients.medical_edit)
- [ ] `PUT /patients/conditions/{condition}`  (updateCondition, patients.medical_edit)
- [ ] `DELETE /patients/conditions/{condition}`  (destroyCondition, patients.medical_edit)
- [ ] `POST /patients/{patient}/medications`  (storeMedication, patients.medical_edit)
- [ ] `DELETE /patients/medications/{medication}`  (destroyMedication, patients.medical_edit)
- [ ] `POST /patients/{patient}/consents`  (storeConsent, patients.medical_edit)
- [ ] `POST /patients/{patient}/attachments`  (storeAttachment, patients.medical_edit)
- [ ] `DELETE /patients/attachments/{attachment}`  (destroyAttachment, patients.medical_edit)
- [ ] `GET /patients/attachments/{attachment}`  (showAttachment, patients.medical)

## Clinic

Visits, queue, triage and vitals, consultation, excuse slips, incidents, parent contact, downtime forms

- [ ] `GET /visits/queue`  (queue, visits.view)
- [ ] `GET /visits/queue/fragment`  (queueFragment, visits.view)
- [ ] `GET /visits`  (index, visits.view)
- [ ] `GET /followups`  (followUps, visits.view)
- [ ] `GET /visits/{visit}`  (show, visits.view)
- [ ] `GET /forms`  (index, visits.view)
- [ ] `GET /forms/{form}`  (show, visits.view)
- [ ] `GET /visits/create`  (create, visits.create)
- [ ] `POST /visits`  (store, visits.create)
- [ ] `POST /visits/{visit}/call`  (call, visits.triage)
- [ ] `PUT /visits/{visit}/priority`  (priority, visits.triage)
- [ ] `POST /visits/{visit}/cancel`  (cancel, visits.create)
- [ ] `POST /visits/{visit}/vitals`  (store, visits.triage)
- [ ] `POST /visits/{visit}/notes`  (storeNote, visits.consult)
- [ ] `POST /visits/{visit}/diagnoses`  (storeDiagnosis, visits.consult)
- [ ] `POST /visits/{visit}/tests`  (storeTest, visits.consult)
- [ ] `POST /visits/{visit}/treatments`  (storeTreatment, visits.consult)
- [ ] `POST /visits/{visit}/outcome`  (outcome, visits.outcome)
- [ ] `POST /visits/{visit}/reopen`  (reopen, visits.consult)
- [ ] `POST /visits/{visit}/excuse`  (store, visits.outcome)
- [ ] `POST /visits/{visit}/contacts`  (store, contacts.manage)
- [ ] `POST /notes/{note}/amend`  (amendNote, visits.consult)
- [ ] `POST /notes/{note}/review`  (reviewNote, visits.review)
- [ ] `DELETE /visit-diagnoses/{visitDiagnosis}`  (destroyDiagnosis, visits.consult)
- [ ] `POST /followups/{visit}/done`  (followUpDone, visits.view)
- [ ] `GET /excuse-slips`  (index, visits.outcome)
- [ ] `GET /excuse-slips/{slip}/print`  (print, visits.outcome)
- [ ] `DELETE /excuse-slips/{slip}`  (destroy, visits.outcome)
- [ ] `GET /incidents`  (index, incidents.manage)
- [ ] `GET /incidents/create`  (create, incidents.manage)
- [ ] `POST /incidents`  (store, incidents.manage)
- [ ] `GET /incidents/{incident}`  (show, incidents.manage)
- [ ] `GET /incidents/{incident}/print`  (print, incidents.manage)
- [ ] `GET /contacts`  (index, contacts.manage)
- [ ] `POST /contacts`  (storeStandalone, contacts.manage)

## Laboratory

Test requests, samples, results, result slip

- [ ] `GET /laboratory`  (index, lab.view)
- [ ] `GET /laboratory/create`  (create, lab.view, lab.request)
- [ ] `POST /laboratory`  (store, lab.view, lab.request)
- [ ] `GET /laboratory/{labRequest}`  (show, lab.view)
- [ ] `GET /laboratory/{labRequest}/print`  (print, lab.view)
- [ ] `POST /laboratory/{labRequest}/collect`  (collect, lab.view, lab.result)
- [ ] `PUT /laboratory/{labRequest}/results`  (results, lab.view, lab.result)
- [ ] `POST /laboratory/{labRequest}/cancel`  (cancel, lab.view)

## Pharmacy

Catalogue, receiving, batches, FEFO dispensing, prescriptions, stock-take, requisitions, suppliers, medication rounds

- [ ] `GET /visits/{visit}/prescribe`  (create, prescriptions.create)
- [ ] `GET /prescriptions`  (index, pharmacy.dispense)
- [ ] `POST /prescriptions/check`  (check, prescriptions.create)
- [ ] `POST /prescriptions`  (store, prescriptions.create)
- [ ] `GET /prescriptions/{prescription}`  (show, any signed-in user)
- [ ] `POST /prescriptions/{prescription}/dispense`  (dispense, pharmacy.dispense)
- [ ] `POST /prescriptions/{prescription}/cancel`  (cancel, any signed-in user)
- [ ] `GET /prescriptions/{prescription}/print`  (print, any signed-in user)
- [ ] `GET /prescriptions/items/{prescriptionItem}/label`  (label, any signed-in user)
- [ ] `GET /pharmacy/items`  (index, pharmacy.view)
- [ ] `GET /pharmacy/items/create`  (create, pharmacy.view, pharmacy.catalogue)
- [ ] `POST /pharmacy/items`  (store, pharmacy.view, pharmacy.catalogue)
- [ ] `GET /pharmacy/items/{item}`  (show, pharmacy.view)
- [ ] `GET /pharmacy/items/{item}/edit`  (edit, pharmacy.view, pharmacy.catalogue)
- [ ] `PUT /pharmacy/items/{item}`  (update, pharmacy.view, pharmacy.catalogue)
- [ ] `DELETE /pharmacy/items/{item}`  (destroy, pharmacy.view, pharmacy.catalogue)
- [ ] `GET /pharmacy/batches`  (index, pharmacy.view)
- [ ] `POST /pharmacy/batches/{batch}/adjust`  (adjust, pharmacy.view, pharmacy.adjust)
- [ ] `POST /pharmacy/batches/{batch}/quarantine`  (quarantine, pharmacy.view, pharmacy.adjust)
- [ ] `POST /pharmacy/batches/write-off-expired`  (writeOffExpired, pharmacy.view, pharmacy.adjust)
- [ ] `GET /pharmacy/movements`  (movements, pharmacy.view)
- [ ] `GET /pharmacy/receipts`  (index, pharmacy.view)
- [ ] `GET /pharmacy/receipts/{receipt}`  (show, pharmacy.view)
- [ ] `GET /pharmacy/receive`  (create, pharmacy.receive)
- [ ] `POST /pharmacy/receive`  (store, pharmacy.receive)
- [ ] `GET /pharmacy/stocktakes`  (index, pharmacy.stocktake)
- [ ] `POST /pharmacy/stocktakes`  (store, pharmacy.stocktake)
- [ ] `GET /pharmacy/stocktakes/{stocktake}`  (show, pharmacy.stocktake)
- [ ] `PUT /pharmacy/stocktakes/{stocktake}`  (update, pharmacy.stocktake)
- [ ] `PUT /pharmacy/stocktakes/{stocktake}/finalise`  (finalise, pharmacy.stocktake)
- [ ] `GET /pharmacy/requisitions`  (index, any signed-in user)
- [ ] `GET /pharmacy/requisitions/create`  (create, pharmacy.requisitions)
- [ ] `POST /pharmacy/requisitions`  (store, pharmacy.requisitions)
- [ ] `GET /pharmacy/requisitions/{requisition}`  (show, any signed-in user)
- [ ] `POST /pharmacy/requisitions/{requisition}/submit`  (submit, pharmacy.requisitions)
- [ ] `POST /pharmacy/requisitions/{requisition}/decide`  (decide, pharmacy.approve)
- [ ] `POST /pharmacy/requisitions/{requisition}/progress`  (progress, pharmacy.requisitions)
- [ ] `GET /pharmacy/suppliers`  (index, pharmacy.suppliers)
- [ ] `POST /pharmacy/suppliers`  (store, pharmacy.suppliers)
- [ ] `GET /pharmacy/suppliers/{supplier}`  (show, pharmacy.suppliers)
- [ ] `PUT /pharmacy/suppliers/{supplier}`  (update, pharmacy.suppliers)
- [ ] `DELETE /pharmacy/suppliers/{supplier}`  (destroy, pharmacy.suppliers)
- [ ] `GET /pharmacy/dosing`  (index, pharmacy.catalogue)
- [ ] `POST /pharmacy/dosing`  (store, pharmacy.catalogue)
- [ ] `PUT /pharmacy/dosing/{template}`  (update, pharmacy.catalogue)
- [ ] `DELETE /pharmacy/dosing/{template}`  (destroy, pharmacy.catalogue)
- [ ] `GET /medication/round`  (round, medication.administer)
- [ ] `POST /medication/doses/{dose}`  (record, medication.administer)
- [ ] `POST /medication/schedules`  (storeSchedule, medication.administer)
- [ ] `POST /medication/schedules/{schedule}/stop`  (stopSchedule, medication.administer)
- [ ] `GET /medication/home-medicines`  (index, medication.administer)
- [ ] `POST /medication/home-medicines`  (store, medication.administer)
- [ ] `PUT /medication/home-medicines/{homeMedicine}`  (update, medication.administer)

## SickBay

Beds, admissions, observations, handover

- [ ] `GET /sickbay/status`  (status, sickbay.status)
- [ ] `GET /sickbay`  (index, sickbay.manage)
- [ ] `GET /sickbay/fragment`  (fragment, sickbay.manage)
- [ ] `GET /sickbay/admissions`  (admissions, sickbay.manage)
- [ ] `GET /sickbay/admit`  (create, sickbay.manage)
- [ ] `POST /sickbay`  (store, sickbay.manage)
- [ ] `GET /sickbay/admissions/{admission}`  (show, sickbay.manage)
- [ ] `POST /sickbay/admissions/{admission}/observations`  (observe, sickbay.manage)
- [ ] `POST /sickbay/admissions/{admission}/move`  (move, sickbay.manage)
- [ ] `POST /sickbay/admissions/{admission}/discharge`  (discharge, sickbay.manage)
- [ ] `GET /handovers`  (index, sickbay.manage)
- [ ] `POST /handovers`  (store, sickbay.manage)
- [ ] `POST /handovers/{handover}/acknowledge`  (acknowledge, sickbay.manage)

## Referral

Referrals and hospital directory

- [ ] `GET /referrals`  (index, referrals.view)
- [ ] `GET /referrals/{referral}`  (show, referrals.view)
- [ ] `GET /referrals/{referral}/letter`  (letter, referrals.view)
- [ ] `GET /hospitals`  (index, referrals.view)
- [ ] `GET /referrals/create`  (create, referrals.manage)
- [ ] `POST /referrals`  (store, referrals.manage)
- [ ] `PUT /referrals/{referral}`  (update, referrals.manage)
- [ ] `POST /hospitals`  (store, referrals.manage)
- [ ] `PUT /hospitals/{hospital}`  (update, referrals.manage)
- [ ] `DELETE /hospitals/{hospital}`  (destroy, referrals.manage)

## Emergency

Protocols, emergency records, first-aid kits

- [ ] `GET /emergency/protocols`  (index, protocols.view)
- [ ] `GET /emergency/protocols/{protocol}`  (show, protocols.view)
- [ ] `GET /emergency/records`  (index, emergencies.manage)
- [ ] `GET /emergency/records/create`  (create, emergencies.manage)
- [ ] `POST /emergency/records`  (store, emergencies.manage)
- [ ] `GET /emergency/records/patient/{patient}`  (patientCard, emergencies.manage)
- [ ] `GET /emergency/records/{emergency}`  (show, emergencies.manage)
- [ ] `PUT /emergency/records/{emergency}`  (update, emergencies.manage)
- [ ] `GET /emergency/kits`  (index, emergencies.manage)
- [ ] `POST /emergency/kits`  (store, emergencies.manage)
- [ ] `GET /emergency/kits/{kit}`  (show, emergencies.manage)
- [ ] `PUT /emergency/kits/{kit}`  (update, emergencies.manage)
- [ ] `POST /emergency/kits/{kit}/restock`  (restock, emergencies.manage)

## Immunisation

Records, due list, campaigns

- [ ] `GET /immunisations`  (index, immunisations.view)
- [ ] `GET /immunisations/due`  (due, immunisations.view)
- [ ] `GET /immunisations/campaigns`  (index, immunisations.view)
- [ ] `GET /immunisations/campaigns/{campaign}`  (show, immunisations.view)
- [ ] `GET /immunisations/create`  (create, immunisations.manage)
- [ ] `POST /immunisations`  (store, immunisations.manage)
- [ ] `DELETE /immunisations/{immunisation}`  (destroy, immunisations.manage)
- [ ] `POST /immunisations/campaigns`  (store, immunisations.manage)
- [ ] `PUT /immunisations/campaigns/{campaign}`  (update, immunisations.manage)
- [ ] `POST /immunisations/campaigns/{campaign}/record`  (record, immunisations.manage)

## Reports

11 reports with filters, PDF, Excel, print, individual student report

- [ ] `GET /reports`  (index, reports.view)
- [ ] `GET /reports/{report}`  (show, reports.view)
- [ ] `GET /reports/{report}/export/{format}`  (export, reports.view, reports.export)

## Admin

Staff, roles, settings, master lists, audit log, backups, privacy, roster, issued documents

- [ ] `POST /lists/{resource}/quick-add`  (store, lists.quickadd)
- [ ] `GET /admin/users`  (index, users.manage)
- [ ] `GET /admin/users/create`  (create, users.manage)
- [ ] `POST /admin/users`  (store, users.manage)
- [ ] `GET /admin/users/{user}/edit`  (edit, users.manage)
- [ ] `PUT /admin/users/{user}`  (update, users.manage)
- [ ] `POST /admin/users/{user}/suspend`  (suspend, users.manage)
- [ ] `POST /admin/users/{user}/activate`  (activate, users.manage)
- [ ] `POST /admin/users/{user}/unlock`  (unlock, users.manage)
- [ ] `POST /admin/users/{user}/reset-password`  (resetPassword, users.manage)
- [ ] `GET /admin/roles`  (index, roles.manage)
- [ ] `GET /admin/roles/{role}/edit`  (edit, roles.manage)
- [ ] `PUT /admin/roles/{role}`  (update, roles.manage)
- [ ] `GET /admin/settings`  (index, settings.manage)
- [ ] `PUT /admin/settings/school`  (school, settings.manage)
- [ ] `PUT /admin/settings/clinic`  (clinic, settings.manage)
- [ ] `PUT /admin/settings/ranges`  (ranges, settings.manage)
- [ ] `POST /admin/settings/wards`  (storeWard, settings.manage)
- [ ] `DELETE /admin/settings/wards/{ward}`  (destroyWard, settings.manage)
- [ ] `POST /admin/settings/wards/{ward}/beds`  (storeBed, settings.manage)
- [ ] `DELETE /admin/settings/beds/{bed}`  (destroyBed, settings.manage)
- [ ] `GET /admin/master`  (index, master.manage)
- [ ] `GET /admin/master/{resource}`  (list, master.manage)
- [ ] `POST /admin/master/{resource}/bulk`  (bulk, master.manage)
- [ ] `POST /admin/master/{resource}`  (store, master.manage)
- [ ] `PUT /admin/master/{resource}/{id}`  (update, master.manage)
- [ ] `DELETE /admin/master/{resource}/{id}`  (destroy, master.manage)
- [ ] `GET /admin/roster`  (index, settings.manage)
- [ ] `POST /admin/roster`  (store, settings.manage)
- [ ] `DELETE /admin/roster/{duty}`  (destroy, settings.manage)
- [ ] `GET /admin/audit`  (index, audit.view)
- [ ] `GET /admin/documents`  (index, audit.view)
- [ ] `POST /admin/documents/{verification}/revoke`  (revoke, audit.view)
- [ ] `POST /admin/documents/{verification}/restore`  (restore, audit.view)
- [ ] `GET /admin/backups`  (index, backups.manage)
- [ ] `POST /admin/backups`  (store, backups.manage)
- [ ] `GET /admin/backups/{backup}/download`  (download, backups.manage)
- [ ] `POST /admin/backups/{backup}/restore`  (restore, backups.manage)
- [ ] `DELETE /admin/backups/{backup}`  (destroy, backups.manage)
- [ ] `GET /admin/privacy`  (index, privacy.manage)
- [ ] `PUT /admin/privacy/restricted/{user}`  (updateAccess, privacy.manage)
- [ ] `PUT /admin/privacy/notice`  (updateNotice, privacy.manage)

## Verify and media

Public document verification, logos and photos

- [ ] `GET /verify`  (index, public or signed-in)
- [ ] `POST /verify`  (lookup, public or signed-in)
- [ ] `GET /verify/{code}`  (show, public or signed-in)
- [ ] `GET /media/brand/{file}`  (brand, public or signed-in)
- [ ] `GET|POST|PUT|PATCH|DELETE|OPTIONS //`  (Illuminate\Routing\RedirectController, public or signed-in)
- [ ] `GET /media/photo/{file}`  (photo, patients.view)

## Permissions and roles

52 permissions in 10 groups and 9 default roles (see `docs/parity/permissions.json`).

- [ ] role `super_admin`: Super admin (all permissions)
- [ ] role `nurse`: School nurse (34 permissions)
- [ ] role `doctor`: Doctor (35 permissions)
- [ ] role `pharmacist`: Pharmacist / store keeper (12 permissions)
- [ ] role `records_officer`: Records officer (8 permissions)
- [ ] role `lab_scientist`: Laboratory scientist / technician (8 permissions)
- [ ] role `principal`: Principal / vice principal (7 permissions)
- [ ] role `house_master`: House master / matron (3 permissions)
- [ ] role `class_teacher`: Class teacher (2 permissions)
