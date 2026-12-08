import { relations } from "drizzle-orm/relations";
import { schools, labTests, users, medicationAdministrations, medicationSchedules, patients, beds, wards, complaints, stockBatches, dispensings, items, prescriptionItems, visits, guardians, roles, schoolClasses, sickbayAdmissions, visitDiagnoses, diagnoses, normalRanges, patientAllergies, patientConditions, patientMedications, labRequests, parentContacts, arms, attachments, clinicalNotes, dosingTemplates, dutyRosters, emergencies, emergencyProtocols, excuseSlips, documentVerifications, homeMedicines, hospitals, hostels, houses, vaccinationCampaigns, immunisations, vaccines, incidents, firstAidKits, firstAidRestocks, rapidTests, referrals, requisitionLines, requisitions, sequences, prescriptions, academicSessions, sickbayObservations, stockReceipts, suppliers, stocktakeLines, stocktakes, terms, stockMovements, settings, shiftHandovers, treatments, vitals, consents, firstAidKitItems, labRequestItems, userRestrictedAccess, permissions, permissionRole } from "./schema";

export const labTestsRelations = relations(labTests, ({one, many}) => ({
	school: one(schools, {
		fields: [labTests.schoolId],
		references: [schools.id]
	}),
	labRequestItems: many(labRequestItems),
}));

export const schoolsRelations = relations(schools, ({many}) => ({
	labTests: many(labTests),
	medicationAdministrations: many(medicationAdministrations),
	beds: many(beds),
	complaints: many(complaints),
	dispensings: many(dispensings),
	roles: many(roles),
	schoolClasses: many(schoolClasses),
	sickbayAdmissions: many(sickbayAdmissions),
	normalRanges: many(normalRanges),
	labRequests: many(labRequests),
	medicationSchedules: many(medicationSchedules),
	parentContacts: many(parentContacts),
	arms: many(arms),
	attachments: many(attachments),
	clinicalNotes: many(clinicalNotes),
	dosingTemplates: many(dosingTemplates),
	dutyRosters: many(dutyRosters),
	emergencies: many(emergencies),
	emergencyProtocols: many(emergencyProtocols),
	excuseSlips: many(excuseSlips),
	diagnoses: many(diagnoses),
	documentVerifications: many(documentVerifications),
	homeMedicines: many(homeMedicines),
	hospitals: many(hospitals),
	hostels: many(hostels),
	houses: many(houses),
	immunisations: many(immunisations),
	incidents: many(incidents),
	firstAidKits: many(firstAidKits),
	items: many(items),
	rapidTests: many(rapidTests),
	referrals: many(referrals),
	sequences: many(sequences),
	prescriptions: many(prescriptions),
	patients: many(patients),
	requisitions: many(requisitions),
	stockReceipts: many(stockReceipts),
	suppliers: many(suppliers),
	terms: many(terms),
	stockMovements: many(stockMovements),
	stockBatches: many(stockBatches),
	users: many(users),
	settings: many(settings),
	shiftHandovers: many(shiftHandovers),
	stocktakes: many(stocktakes),
	treatments: many(treatments),
	vaccinationCampaigns: many(vaccinationCampaigns),
	visits: many(visits),
	vaccines: many(vaccines),
	vitals: many(vitals),
	academicSessions: many(academicSessions),
	wards: many(wards),
}));

export const medicationAdministrationsRelations = relations(medicationAdministrations, ({one}) => ({
	user: one(users, {
		fields: [medicationAdministrations.administeredBy],
		references: [users.id]
	}),
	medicationSchedule: one(medicationSchedules, {
		fields: [medicationAdministrations.medicationScheduleId],
		references: [medicationSchedules.id]
	}),
	patient: one(patients, {
		fields: [medicationAdministrations.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [medicationAdministrations.schoolId],
		references: [schools.id]
	}),
}));

export const usersRelations = relations(users, ({one, many}) => ({
	medicationAdministrations: many(medicationAdministrations),
	dispensings: many(dispensings),
	sickbayAdmissions_admittedBy: many(sickbayAdmissions, {
		relationName: "sickbayAdmissions_admittedBy_users_id"
	}),
	sickbayAdmissions_dischargedBy: many(sickbayAdmissions, {
		relationName: "sickbayAdmissions_dischargedBy_users_id"
	}),
	visitDiagnoses: many(visitDiagnoses),
	patientAllergies: many(patientAllergies),
	patientConditions: many(patientConditions),
	labRequests_collectedBy: many(labRequests, {
		relationName: "labRequests_collectedBy_users_id"
	}),
	labRequests_requestedBy: many(labRequests, {
		relationName: "labRequests_requestedBy_users_id"
	}),
	medicationSchedules: many(medicationSchedules),
	parentContacts: many(parentContacts),
	attachments: many(attachments),
	clinicalNotes_authorId: many(clinicalNotes, {
		relationName: "clinicalNotes_authorId_users_id"
	}),
	clinicalNotes_reviewedBy: many(clinicalNotes, {
		relationName: "clinicalNotes_reviewedBy_users_id"
	}),
	dutyRosters: many(dutyRosters),
	emergencies: many(emergencies),
	excuseSlips: many(excuseSlips),
	documentVerifications: many(documentVerifications),
	homeMedicines: many(homeMedicines),
	immunisations: many(immunisations),
	incidents: many(incidents),
	firstAidRestocks: many(firstAidRestocks),
	rapidTests: many(rapidTests),
	referrals_escortUserId: many(referrals, {
		relationName: "referrals_escortUserId_users_id"
	}),
	referrals_parentNotifiedBy: many(referrals, {
		relationName: "referrals_parentNotifiedBy_users_id"
	}),
	referrals_referredBy: many(referrals, {
		relationName: "referrals_referredBy_users_id"
	}),
	referrals_resultRecordedBy: many(referrals, {
		relationName: "referrals_resultRecordedBy_users_id"
	}),
	prescriptions: many(prescriptions),
	requisitions_decidedBy: many(requisitions, {
		relationName: "requisitions_decidedBy_users_id"
	}),
	requisitions_requestedBy: many(requisitions, {
		relationName: "requisitions_requestedBy_users_id"
	}),
	sickbayObservations: many(sickbayObservations),
	stockReceipts: many(stockReceipts),
	stockMovements: many(stockMovements),
	schoolClass: one(schoolClasses, {
		fields: [users.assignedClassId],
		references: [schoolClasses.id]
	}),
	house: one(houses, {
		fields: [users.assignedHouseId],
		references: [houses.id]
	}),
	role: one(roles, {
		fields: [users.roleId],
		references: [roles.id]
	}),
	school: one(schools, {
		fields: [users.schoolId],
		references: [schools.id]
	}),
	shiftHandovers_acknowledgedBy: many(shiftHandovers, {
		relationName: "shiftHandovers_acknowledgedBy_users_id"
	}),
	shiftHandovers_fromUserId: many(shiftHandovers, {
		relationName: "shiftHandovers_fromUserId_users_id"
	}),
	stocktakes_createdBy: many(stocktakes, {
		relationName: "stocktakes_createdBy_users_id"
	}),
	stocktakes_finalisedBy: many(stocktakes, {
		relationName: "stocktakes_finalisedBy_users_id"
	}),
	treatments: many(treatments),
	vaccinationCampaigns: many(vaccinationCampaigns),
	visits_attendedBy: many(visits, {
		relationName: "visits_attendedBy_users_id"
	}),
	visits_createdBy: many(visits, {
		relationName: "visits_createdBy_users_id"
	}),
	vitals: many(vitals),
	consents: many(consents),
	labRequestItems: many(labRequestItems),
	userRestrictedAccesses: many(userRestrictedAccess),
}));

export const medicationSchedulesRelations = relations(medicationSchedules, ({one, many}) => ({
	medicationAdministrations: many(medicationAdministrations),
	user: one(users, {
		fields: [medicationSchedules.createdBy],
		references: [users.id]
	}),
	item: one(items, {
		fields: [medicationSchedules.itemId],
		references: [items.id]
	}),
	patient: one(patients, {
		fields: [medicationSchedules.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [medicationSchedules.schoolId],
		references: [schools.id]
	}),
}));

export const patientsRelations = relations(patients, ({one, many}) => ({
	medicationAdministrations: many(medicationAdministrations),
	dispensings: many(dispensings),
	guardians: many(guardians),
	sickbayAdmissions: many(sickbayAdmissions),
	patientAllergies: many(patientAllergies),
	patientConditions: many(patientConditions),
	patientMedications: many(patientMedications),
	labRequests: many(labRequests),
	medicationSchedules: many(medicationSchedules),
	parentContacts: many(parentContacts),
	clinicalNotes: many(clinicalNotes),
	emergencies: many(emergencies),
	excuseSlips: many(excuseSlips),
	homeMedicines: many(homeMedicines),
	immunisations: many(immunisations),
	incidents: many(incidents),
	rapidTests: many(rapidTests),
	referrals: many(referrals),
	prescriptions: many(prescriptions),
	academicSession: one(academicSessions, {
		fields: [patients.admissionSessionId],
		references: [academicSessions.id]
	}),
	arm: one(arms, {
		fields: [patients.armId],
		references: [arms.id]
	}),
	hostel: one(hostels, {
		fields: [patients.hostelId],
		references: [hostels.id]
	}),
	house: one(houses, {
		fields: [patients.houseId],
		references: [houses.id]
	}),
	schoolClass: one(schoolClasses, {
		fields: [patients.schoolClassId],
		references: [schoolClasses.id]
	}),
	school: one(schools, {
		fields: [patients.schoolId],
		references: [schools.id]
	}),
	treatments: many(treatments),
	visits: many(visits),
	vitals: many(vitals),
	consents: many(consents),
}));

export const bedsRelations = relations(beds, ({one, many}) => ({
	school: one(schools, {
		fields: [beds.schoolId],
		references: [schools.id]
	}),
	ward: one(wards, {
		fields: [beds.wardId],
		references: [wards.id]
	}),
	sickbayAdmissions: many(sickbayAdmissions),
}));

export const wardsRelations = relations(wards, ({one, many}) => ({
	beds: many(beds),
	school: one(schools, {
		fields: [wards.schoolId],
		references: [schools.id]
	}),
}));

export const complaintsRelations = relations(complaints, ({one}) => ({
	school: one(schools, {
		fields: [complaints.schoolId],
		references: [schools.id]
	}),
}));

export const dispensingsRelations = relations(dispensings, ({one}) => ({
	stockBatch: one(stockBatches, {
		fields: [dispensings.batchId],
		references: [stockBatches.id]
	}),
	user: one(users, {
		fields: [dispensings.dispensedBy],
		references: [users.id]
	}),
	item: one(items, {
		fields: [dispensings.itemId],
		references: [items.id]
	}),
	patient: one(patients, {
		fields: [dispensings.patientId],
		references: [patients.id]
	}),
	prescriptionItem: one(prescriptionItems, {
		fields: [dispensings.prescriptionItemId],
		references: [prescriptionItems.id]
	}),
	school: one(schools, {
		fields: [dispensings.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [dispensings.visitId],
		references: [visits.id]
	}),
}));

export const stockBatchesRelations = relations(stockBatches, ({one, many}) => ({
	dispensings: many(dispensings),
	stocktakeLines: many(stocktakeLines),
	stockMovements: many(stockMovements),
	item: one(items, {
		fields: [stockBatches.itemId],
		references: [items.id]
	}),
	school: one(schools, {
		fields: [stockBatches.schoolId],
		references: [schools.id]
	}),
	stockReceipt: one(stockReceipts, {
		fields: [stockBatches.stockReceiptId],
		references: [stockReceipts.id]
	}),
	supplier: one(suppliers, {
		fields: [stockBatches.supplierId],
		references: [suppliers.id]
	}),
}));

export const itemsRelations = relations(items, ({one, many}) => ({
	dispensings: many(dispensings),
	medicationSchedules: many(medicationSchedules),
	dosingTemplates: many(dosingTemplates),
	school: one(schools, {
		fields: [items.schoolId],
		references: [schools.id]
	}),
	requisitionLines: many(requisitionLines),
	prescriptionItems: many(prescriptionItems),
	stocktakeLines: many(stocktakeLines),
	stockMovements: many(stockMovements),
	stockBatches: many(stockBatches),
	firstAidKitItems: many(firstAidKitItems),
}));

export const prescriptionItemsRelations = relations(prescriptionItems, ({one, many}) => ({
	dispensings: many(dispensings),
	item: one(items, {
		fields: [prescriptionItems.itemId],
		references: [items.id]
	}),
	prescription: one(prescriptions, {
		fields: [prescriptionItems.prescriptionId],
		references: [prescriptions.id]
	}),
}));

export const visitsRelations = relations(visits, ({one, many}) => ({
	dispensings: many(dispensings),
	sickbayAdmissions: many(sickbayAdmissions),
	visitDiagnoses: many(visitDiagnoses),
	labRequests: many(labRequests),
	parentContacts: many(parentContacts),
	clinicalNotes: many(clinicalNotes),
	emergencies: many(emergencies),
	excuseSlips: many(excuseSlips),
	incidents: many(incidents),
	rapidTests: many(rapidTests),
	referrals: many(referrals),
	prescriptions: many(prescriptions),
	treatments: many(treatments),
	academicSession: one(academicSessions, {
		fields: [visits.academicSessionId],
		references: [academicSessions.id]
	}),
	user_attendedBy: one(users, {
		fields: [visits.attendedBy],
		references: [users.id],
		relationName: "visits_attendedBy_users_id"
	}),
	user_createdBy: one(users, {
		fields: [visits.createdBy],
		references: [users.id],
		relationName: "visits_createdBy_users_id"
	}),
	patient: one(patients, {
		fields: [visits.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [visits.schoolId],
		references: [schools.id]
	}),
	term: one(terms, {
		fields: [visits.termId],
		references: [terms.id]
	}),
}));

export const guardiansRelations = relations(guardians, ({one, many}) => ({
	patient: one(patients, {
		fields: [guardians.patientId],
		references: [patients.id]
	}),
	parentContacts: many(parentContacts),
}));

export const rolesRelations = relations(roles, ({one, many}) => ({
	school: one(schools, {
		fields: [roles.schoolId],
		references: [schools.id]
	}),
	users: many(users),
	permissionRoles: many(permissionRole),
}));

export const schoolClassesRelations = relations(schoolClasses, ({one, many}) => ({
	school: one(schools, {
		fields: [schoolClasses.schoolId],
		references: [schools.id]
	}),
	patients: many(patients),
	users: many(users),
}));

export const sickbayAdmissionsRelations = relations(sickbayAdmissions, ({one, many}) => ({
	user_admittedBy: one(users, {
		fields: [sickbayAdmissions.admittedBy],
		references: [users.id],
		relationName: "sickbayAdmissions_admittedBy_users_id"
	}),
	bed: one(beds, {
		fields: [sickbayAdmissions.bedId],
		references: [beds.id]
	}),
	user_dischargedBy: one(users, {
		fields: [sickbayAdmissions.dischargedBy],
		references: [users.id],
		relationName: "sickbayAdmissions_dischargedBy_users_id"
	}),
	patient: one(patients, {
		fields: [sickbayAdmissions.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [sickbayAdmissions.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [sickbayAdmissions.visitId],
		references: [visits.id]
	}),
	sickbayObservations: many(sickbayObservations),
}));

export const visitDiagnosesRelations = relations(visitDiagnoses, ({one}) => ({
	user: one(users, {
		fields: [visitDiagnoses.createdBy],
		references: [users.id]
	}),
	diagnosis: one(diagnoses, {
		fields: [visitDiagnoses.diagnosisId],
		references: [diagnoses.id]
	}),
	visit: one(visits, {
		fields: [visitDiagnoses.visitId],
		references: [visits.id]
	}),
}));

export const diagnosesRelations = relations(diagnoses, ({one, many}) => ({
	visitDiagnoses: many(visitDiagnoses),
	school: one(schools, {
		fields: [diagnoses.schoolId],
		references: [schools.id]
	}),
}));

export const normalRangesRelations = relations(normalRanges, ({one}) => ({
	school: one(schools, {
		fields: [normalRanges.schoolId],
		references: [schools.id]
	}),
}));

export const patientAllergiesRelations = relations(patientAllergies, ({one}) => ({
	patient: one(patients, {
		fields: [patientAllergies.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [patientAllergies.recordedBy],
		references: [users.id]
	}),
}));

export const patientConditionsRelations = relations(patientConditions, ({one}) => ({
	patient: one(patients, {
		fields: [patientConditions.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [patientConditions.recordedBy],
		references: [users.id]
	}),
}));

export const patientMedicationsRelations = relations(patientMedications, ({one}) => ({
	patient: one(patients, {
		fields: [patientMedications.patientId],
		references: [patients.id]
	}),
}));

export const labRequestsRelations = relations(labRequests, ({one, many}) => ({
	user_collectedBy: one(users, {
		fields: [labRequests.collectedBy],
		references: [users.id],
		relationName: "labRequests_collectedBy_users_id"
	}),
	patient: one(patients, {
		fields: [labRequests.patientId],
		references: [patients.id]
	}),
	user_requestedBy: one(users, {
		fields: [labRequests.requestedBy],
		references: [users.id],
		relationName: "labRequests_requestedBy_users_id"
	}),
	school: one(schools, {
		fields: [labRequests.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [labRequests.visitId],
		references: [visits.id]
	}),
	labRequestItems: many(labRequestItems),
}));

export const parentContactsRelations = relations(parentContacts, ({one}) => ({
	user: one(users, {
		fields: [parentContacts.contactedBy],
		references: [users.id]
	}),
	guardian: one(guardians, {
		fields: [parentContacts.guardianId],
		references: [guardians.id]
	}),
	patient: one(patients, {
		fields: [parentContacts.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [parentContacts.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [parentContacts.visitId],
		references: [visits.id]
	}),
}));

export const armsRelations = relations(arms, ({one, many}) => ({
	school: one(schools, {
		fields: [arms.schoolId],
		references: [schools.id]
	}),
	patients: many(patients),
}));

export const attachmentsRelations = relations(attachments, ({one}) => ({
	school: one(schools, {
		fields: [attachments.schoolId],
		references: [schools.id]
	}),
	user: one(users, {
		fields: [attachments.uploadedBy],
		references: [users.id]
	}),
}));

export const clinicalNotesRelations = relations(clinicalNotes, ({one, many}) => ({
	clinicalNote: one(clinicalNotes, {
		fields: [clinicalNotes.amendsNoteId],
		references: [clinicalNotes.id],
		relationName: "clinicalNotes_amendsNoteId_clinicalNotes_id"
	}),
	clinicalNotes: many(clinicalNotes, {
		relationName: "clinicalNotes_amendsNoteId_clinicalNotes_id"
	}),
	user_authorId: one(users, {
		fields: [clinicalNotes.authorId],
		references: [users.id],
		relationName: "clinicalNotes_authorId_users_id"
	}),
	patient: one(patients, {
		fields: [clinicalNotes.patientId],
		references: [patients.id]
	}),
	user_reviewedBy: one(users, {
		fields: [clinicalNotes.reviewedBy],
		references: [users.id],
		relationName: "clinicalNotes_reviewedBy_users_id"
	}),
	school: one(schools, {
		fields: [clinicalNotes.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [clinicalNotes.visitId],
		references: [visits.id]
	}),
}));

export const dosingTemplatesRelations = relations(dosingTemplates, ({one}) => ({
	item: one(items, {
		fields: [dosingTemplates.itemId],
		references: [items.id]
	}),
	school: one(schools, {
		fields: [dosingTemplates.schoolId],
		references: [schools.id]
	}),
}));

export const dutyRostersRelations = relations(dutyRosters, ({one}) => ({
	school: one(schools, {
		fields: [dutyRosters.schoolId],
		references: [schools.id]
	}),
	user: one(users, {
		fields: [dutyRosters.userId],
		references: [users.id]
	}),
}));

export const emergenciesRelations = relations(emergencies, ({one}) => ({
	patient: one(patients, {
		fields: [emergencies.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [emergencies.recordedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [emergencies.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [emergencies.visitId],
		references: [visits.id]
	}),
}));

export const emergencyProtocolsRelations = relations(emergencyProtocols, ({one}) => ({
	school: one(schools, {
		fields: [emergencyProtocols.schoolId],
		references: [schools.id]
	}),
}));

export const excuseSlipsRelations = relations(excuseSlips, ({one}) => ({
	user: one(users, {
		fields: [excuseSlips.issuedBy],
		references: [users.id]
	}),
	patient: one(patients, {
		fields: [excuseSlips.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [excuseSlips.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [excuseSlips.visitId],
		references: [visits.id]
	}),
}));

export const documentVerificationsRelations = relations(documentVerifications, ({one}) => ({
	user: one(users, {
		fields: [documentVerifications.issuedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [documentVerifications.schoolId],
		references: [schools.id]
	}),
}));

export const homeMedicinesRelations = relations(homeMedicines, ({one}) => ({
	patient: one(patients, {
		fields: [homeMedicines.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [homeMedicines.receivedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [homeMedicines.schoolId],
		references: [schools.id]
	}),
}));

export const hospitalsRelations = relations(hospitals, ({one, many}) => ({
	school: one(schools, {
		fields: [hospitals.schoolId],
		references: [schools.id]
	}),
	referrals: many(referrals),
}));

export const hostelsRelations = relations(hostels, ({one, many}) => ({
	school: one(schools, {
		fields: [hostels.schoolId],
		references: [schools.id]
	}),
	patients: many(patients),
}));

export const housesRelations = relations(houses, ({one, many}) => ({
	school: one(schools, {
		fields: [houses.schoolId],
		references: [schools.id]
	}),
	patients: many(patients),
	users: many(users),
}));

export const immunisationsRelations = relations(immunisations, ({one}) => ({
	vaccinationCampaign: one(vaccinationCampaigns, {
		fields: [immunisations.campaignId],
		references: [vaccinationCampaigns.id]
	}),
	user: one(users, {
		fields: [immunisations.givenBy],
		references: [users.id]
	}),
	patient: one(patients, {
		fields: [immunisations.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [immunisations.schoolId],
		references: [schools.id]
	}),
	vaccine: one(vaccines, {
		fields: [immunisations.vaccineId],
		references: [vaccines.id]
	}),
}));

export const vaccinationCampaignsRelations = relations(vaccinationCampaigns, ({one, many}) => ({
	immunisations: many(immunisations),
	user: one(users, {
		fields: [vaccinationCampaigns.createdBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [vaccinationCampaigns.schoolId],
		references: [schools.id]
	}),
	vaccine: one(vaccines, {
		fields: [vaccinationCampaigns.vaccineId],
		references: [vaccines.id]
	}),
}));

export const vaccinesRelations = relations(vaccines, ({one, many}) => ({
	immunisations: many(immunisations),
	vaccinationCampaigns: many(vaccinationCampaigns),
	school: one(schools, {
		fields: [vaccines.schoolId],
		references: [schools.id]
	}),
}));

export const incidentsRelations = relations(incidents, ({one}) => ({
	patient: one(patients, {
		fields: [incidents.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [incidents.reportedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [incidents.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [incidents.visitId],
		references: [visits.id]
	}),
}));

export const firstAidKitsRelations = relations(firstAidKits, ({one, many}) => ({
	school: one(schools, {
		fields: [firstAidKits.schoolId],
		references: [schools.id]
	}),
	firstAidRestocks: many(firstAidRestocks),
	firstAidKitItems: many(firstAidKitItems),
}));

export const firstAidRestocksRelations = relations(firstAidRestocks, ({one}) => ({
	firstAidKit: one(firstAidKits, {
		fields: [firstAidRestocks.firstAidKitId],
		references: [firstAidKits.id]
	}),
	user: one(users, {
		fields: [firstAidRestocks.restockedBy],
		references: [users.id]
	}),
}));

export const rapidTestsRelations = relations(rapidTests, ({one}) => ({
	patient: one(patients, {
		fields: [rapidTests.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [rapidTests.performedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [rapidTests.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [rapidTests.visitId],
		references: [visits.id]
	}),
}));

export const referralsRelations = relations(referrals, ({one}) => ({
	user_escortUserId: one(users, {
		fields: [referrals.escortUserId],
		references: [users.id],
		relationName: "referrals_escortUserId_users_id"
	}),
	hospital: one(hospitals, {
		fields: [referrals.hospitalId],
		references: [hospitals.id]
	}),
	user_parentNotifiedBy: one(users, {
		fields: [referrals.parentNotifiedBy],
		references: [users.id],
		relationName: "referrals_parentNotifiedBy_users_id"
	}),
	patient: one(patients, {
		fields: [referrals.patientId],
		references: [patients.id]
	}),
	user_referredBy: one(users, {
		fields: [referrals.referredBy],
		references: [users.id],
		relationName: "referrals_referredBy_users_id"
	}),
	user_resultRecordedBy: one(users, {
		fields: [referrals.resultRecordedBy],
		references: [users.id],
		relationName: "referrals_resultRecordedBy_users_id"
	}),
	school: one(schools, {
		fields: [referrals.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [referrals.visitId],
		references: [visits.id]
	}),
}));

export const requisitionLinesRelations = relations(requisitionLines, ({one}) => ({
	item: one(items, {
		fields: [requisitionLines.itemId],
		references: [items.id]
	}),
	requisition: one(requisitions, {
		fields: [requisitionLines.requisitionId],
		references: [requisitions.id]
	}),
}));

export const requisitionsRelations = relations(requisitions, ({one, many}) => ({
	requisitionLines: many(requisitionLines),
	user_decidedBy: one(users, {
		fields: [requisitions.decidedBy],
		references: [users.id],
		relationName: "requisitions_decidedBy_users_id"
	}),
	user_requestedBy: one(users, {
		fields: [requisitions.requestedBy],
		references: [users.id],
		relationName: "requisitions_requestedBy_users_id"
	}),
	school: one(schools, {
		fields: [requisitions.schoolId],
		references: [schools.id]
	}),
}));

export const sequencesRelations = relations(sequences, ({one}) => ({
	school: one(schools, {
		fields: [sequences.schoolId],
		references: [schools.id]
	}),
}));

export const prescriptionsRelations = relations(prescriptions, ({one, many}) => ({
	patient: one(patients, {
		fields: [prescriptions.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [prescriptions.prescribedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [prescriptions.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [prescriptions.visitId],
		references: [visits.id]
	}),
	prescriptionItems: many(prescriptionItems),
}));

export const academicSessionsRelations = relations(academicSessions, ({one, many}) => ({
	patients: many(patients),
	terms: many(terms),
	visits: many(visits),
	school: one(schools, {
		fields: [academicSessions.schoolId],
		references: [schools.id]
	}),
}));

export const sickbayObservationsRelations = relations(sickbayObservations, ({one}) => ({
	user: one(users, {
		fields: [sickbayObservations.recordedBy],
		references: [users.id]
	}),
	sickbayAdmission: one(sickbayAdmissions, {
		fields: [sickbayObservations.sickbayAdmissionId],
		references: [sickbayAdmissions.id]
	}),
}));

export const stockReceiptsRelations = relations(stockReceipts, ({one, many}) => ({
	user: one(users, {
		fields: [stockReceipts.receivedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [stockReceipts.schoolId],
		references: [schools.id]
	}),
	supplier: one(suppliers, {
		fields: [stockReceipts.supplierId],
		references: [suppliers.id]
	}),
	stockBatches: many(stockBatches),
}));

export const suppliersRelations = relations(suppliers, ({one, many}) => ({
	stockReceipts: many(stockReceipts),
	school: one(schools, {
		fields: [suppliers.schoolId],
		references: [schools.id]
	}),
	stockBatches: many(stockBatches),
}));

export const stocktakeLinesRelations = relations(stocktakeLines, ({one}) => ({
	stockBatch: one(stockBatches, {
		fields: [stocktakeLines.batchId],
		references: [stockBatches.id]
	}),
	item: one(items, {
		fields: [stocktakeLines.itemId],
		references: [items.id]
	}),
	stocktake: one(stocktakes, {
		fields: [stocktakeLines.stocktakeId],
		references: [stocktakes.id]
	}),
}));

export const stocktakesRelations = relations(stocktakes, ({one, many}) => ({
	stocktakeLines: many(stocktakeLines),
	user_createdBy: one(users, {
		fields: [stocktakes.createdBy],
		references: [users.id],
		relationName: "stocktakes_createdBy_users_id"
	}),
	user_finalisedBy: one(users, {
		fields: [stocktakes.finalisedBy],
		references: [users.id],
		relationName: "stocktakes_finalisedBy_users_id"
	}),
	school: one(schools, {
		fields: [stocktakes.schoolId],
		references: [schools.id]
	}),
}));

export const termsRelations = relations(terms, ({one, many}) => ({
	academicSession: one(academicSessions, {
		fields: [terms.academicSessionId],
		references: [academicSessions.id]
	}),
	school: one(schools, {
		fields: [terms.schoolId],
		references: [schools.id]
	}),
	visits: many(visits),
}));

export const stockMovementsRelations = relations(stockMovements, ({one}) => ({
	stockBatch: one(stockBatches, {
		fields: [stockMovements.batchId],
		references: [stockBatches.id]
	}),
	item: one(items, {
		fields: [stockMovements.itemId],
		references: [items.id]
	}),
	school: one(schools, {
		fields: [stockMovements.schoolId],
		references: [schools.id]
	}),
	user: one(users, {
		fields: [stockMovements.userId],
		references: [users.id]
	}),
}));

export const settingsRelations = relations(settings, ({one}) => ({
	school: one(schools, {
		fields: [settings.schoolId],
		references: [schools.id]
	}),
}));

export const shiftHandoversRelations = relations(shiftHandovers, ({one}) => ({
	user_acknowledgedBy: one(users, {
		fields: [shiftHandovers.acknowledgedBy],
		references: [users.id],
		relationName: "shiftHandovers_acknowledgedBy_users_id"
	}),
	user_fromUserId: one(users, {
		fields: [shiftHandovers.fromUserId],
		references: [users.id],
		relationName: "shiftHandovers_fromUserId_users_id"
	}),
	school: one(schools, {
		fields: [shiftHandovers.schoolId],
		references: [schools.id]
	}),
}));

export const treatmentsRelations = relations(treatments, ({one}) => ({
	user: one(users, {
		fields: [treatments.givenBy],
		references: [users.id]
	}),
	patient: one(patients, {
		fields: [treatments.patientId],
		references: [patients.id]
	}),
	school: one(schools, {
		fields: [treatments.schoolId],
		references: [schools.id]
	}),
	visit: one(visits, {
		fields: [treatments.visitId],
		references: [visits.id]
	}),
}));

export const vitalsRelations = relations(vitals, ({one}) => ({
	patient: one(patients, {
		fields: [vitals.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [vitals.recordedBy],
		references: [users.id]
	}),
	school: one(schools, {
		fields: [vitals.schoolId],
		references: [schools.id]
	}),
}));

export const consentsRelations = relations(consents, ({one}) => ({
	patient: one(patients, {
		fields: [consents.patientId],
		references: [patients.id]
	}),
	user: one(users, {
		fields: [consents.recordedBy],
		references: [users.id]
	}),
}));

export const firstAidKitItemsRelations = relations(firstAidKitItems, ({one}) => ({
	firstAidKit: one(firstAidKits, {
		fields: [firstAidKitItems.firstAidKitId],
		references: [firstAidKits.id]
	}),
	item: one(items, {
		fields: [firstAidKitItems.itemId],
		references: [items.id]
	}),
}));

export const labRequestItemsRelations = relations(labRequestItems, ({one}) => ({
	labRequest: one(labRequests, {
		fields: [labRequestItems.labRequestId],
		references: [labRequests.id]
	}),
	labTest: one(labTests, {
		fields: [labRequestItems.labTestId],
		references: [labTests.id]
	}),
	user: one(users, {
		fields: [labRequestItems.resultedBy],
		references: [users.id]
	}),
}));

export const userRestrictedAccessRelations = relations(userRestrictedAccess, ({one}) => ({
	user: one(users, {
		fields: [userRestrictedAccess.userId],
		references: [users.id]
	}),
}));

export const permissionRoleRelations = relations(permissionRole, ({one}) => ({
	permission: one(permissions, {
		fields: [permissionRole.permissionId],
		references: [permissions.id]
	}),
	role: one(roles, {
		fields: [permissionRole.roleId],
		references: [roles.id]
	}),
}));

export const permissionsRelations = relations(permissions, ({many}) => ({
	permissionRoles: many(permissionRole),
}));