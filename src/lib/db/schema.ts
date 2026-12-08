import { pgTable, foreignKey, unique, bigserial, bigint, varchar, numeric, boolean, timestamp, index, text, smallint, date, json, integer, uuid, primaryKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const labTests = pgTable("lab_tests", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 150 }).notNull(),
	category: varchar({ length: 60 }).default('Other').notNull(),
	specimen: varchar({ length: 60 }),
	resultType: varchar("result_type", { length: 12 }).default('text').notNull(),
	unit: varchar({ length: 30 }),
	options: varchar({ length: 300 }),
	refLow: numeric("ref_low", { precision: 10, scale:  2 }),
	refHigh: numeric("ref_high", { precision: 10, scale:  2 }),
	refText: varchar("ref_text", { length: 100 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "lab_tests_school_id_foreign"
		}),
	unique("lab_tests_school_id_name_unique").on(table.name, table.schoolId),
]);

export const medicationAdministrations = pgTable("medication_administrations", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	medicationScheduleId: bigint("medication_schedule_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	scheduledAt: timestamp("scheduled_at", { withTimezone: true, mode: 'string' }).notNull(),
	status: varchar({ length: 10 }).default('pending').notNull(),
	administeredAt: timestamp("administered_at", { withTimezone: true, mode: 'string' }),
	administeredBy: bigint("administered_by", { mode: "number" }),
	note: varchar({ length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("med_admin_due_index").using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.scheduledAt.asc().nullsLast().op("timestamptz_ops"), table.status.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.administeredBy],
			foreignColumns: [users.id],
			name: "medication_administrations_administered_by_foreign"
		}),
	foreignKey({
			columns: [table.medicationScheduleId],
			foreignColumns: [medicationSchedules.id],
			name: "medication_administrations_medication_schedule_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "medication_administrations_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "medication_administrations_school_id_foreign"
		}),
	unique("med_admin_schedule_time_unique").on(table.medicationScheduleId, table.scheduledAt),
]);

export const beds = pgTable("beds", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	wardId: bigint("ward_id", { mode: "number" }).notNull(),
	label: varchar({ length: 255 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "beds_school_id_foreign"
		}),
	foreignKey({
			columns: [table.wardId],
			foreignColumns: [wards.id],
			name: "beds_ward_id_foreign"
		}),
]);

export const complaints = pgTable("complaints", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "complaints_school_id_foreign"
		}),
]);

export const dispensings = pgTable("dispensings", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	prescriptionItemId: bigint("prescription_item_id", { mode: "number" }),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	itemId: bigint("item_id", { mode: "number" }).notNull(),
	batchId: bigint("batch_id", { mode: "number" }).notNull(),
	quantity: numeric({ precision: 12, scale:  2 }).notNull(),
	dispensedBy: bigint("dispensed_by", { mode: "number" }).notNull(),
	dispensedAt: timestamp("dispensed_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.itemId.asc().nullsLast().op("int8_ops"), table.dispensedAt.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [stockBatches.id],
			name: "dispensings_batch_id_foreign"
		}),
	foreignKey({
			columns: [table.dispensedBy],
			foreignColumns: [users.id],
			name: "dispensings_dispensed_by_foreign"
		}),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "dispensings_item_id_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "dispensings_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.prescriptionItemId],
			foreignColumns: [prescriptionItems.id],
			name: "dispensings_prescription_item_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "dispensings_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "dispensings_visit_id_foreign"
		}),
]);

export const guardians = pgTable("guardians", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	relationship: varchar({ length: 40 }),
	phone: varchar({ length: 255 }),
	altPhone: varchar("alt_phone", { length: 255 }),
	email: varchar({ length: 255 }),
	address: text(),
	isPreferred: boolean("is_preferred").default(false).notNull(),
	isEmergencyContact: boolean("is_emergency_contact").default(true).notNull(),
	familyDoctor: varchar("family_doctor", { length: 255 }),
	familyHospital: varchar("family_hospital", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "guardians_patient_id_foreign"
		}).onDelete("cascade"),
]);

export const roles = pgTable("roles", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	slug: varchar({ length: 255 }).notNull(),
	description: varchar({ length: 255 }),
	isSystem: boolean("is_system").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "roles_school_id_foreign"
		}),
	unique("roles_school_id_slug_unique").on(table.schoolId, table.slug),
]);

export const schoolClasses = pgTable("school_classes", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	level: smallint().default(sql`'1'`).notNull(),
	nextClassId: bigint("next_class_id", { mode: "number" }),
	isFinal: boolean("is_final").default(false).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "school_classes_school_id_foreign"
		}),
]);

export const sickbayAdmissions = pgTable("sickbay_admissions", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	admissionNo: varchar("admission_no", { length: 30 }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	bedId: bigint("bed_id", { mode: "number" }),
	admittedAt: timestamp("admitted_at", { withTimezone: true, mode: 'string' }).notNull(),
	reason: text().notNull(),
	admittedBy: bigint("admitted_by", { mode: "number" }),
	status: varchar({ length: 12 }).default('admitted').notNull(),
	obsIntervalMinutes: smallint("obs_interval_minutes").default(sql`'240'`).notNull(),
	dischargedAt: timestamp("discharged_at", { withTimezone: true, mode: 'string' }),
	dischargeSummary: text("discharge_summary"),
	dischargeOutcome: varchar("discharge_outcome", { length: 24 }),
	dischargedBy: bigint("discharged_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.status.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.admittedBy],
			foreignColumns: [users.id],
			name: "sickbay_admissions_admitted_by_foreign"
		}),
	foreignKey({
			columns: [table.bedId],
			foreignColumns: [beds.id],
			name: "sickbay_admissions_bed_id_foreign"
		}),
	foreignKey({
			columns: [table.dischargedBy],
			foreignColumns: [users.id],
			name: "sickbay_admissions_discharged_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "sickbay_admissions_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "sickbay_admissions_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "sickbay_admissions_visit_id_foreign"
		}),
]);

export const visitDiagnoses = pgTable("visit_diagnoses", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	visitId: bigint("visit_id", { mode: "number" }).notNull(),
	diagnosisId: bigint("diagnosis_id", { mode: "number" }).notNull(),
	type: varchar({ length: 12 }).default('primary').notNull(),
	notes: varchar({ length: 255 }),
	createdBy: bigint("created_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "visit_diagnoses_created_by_foreign"
		}),
	foreignKey({
			columns: [table.diagnosisId],
			foreignColumns: [diagnoses.id],
			name: "visit_diagnoses_diagnosis_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "visit_diagnoses_visit_id_foreign"
		}).onDelete("cascade"),
]);

export const normalRanges = pgTable("normal_ranges", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	parameter: varchar({ length: 255 }).notNull(),
	ageMin: numeric("age_min", { precision: 5, scale:  1 }).default('0').notNull(),
	ageMax: numeric("age_max", { precision: 5, scale:  1 }).default('120').notNull(),
	minValue: numeric("min_value", { precision: 7, scale:  1 }),
	maxValue: numeric("max_value", { precision: 7, scale:  1 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.parameter.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "normal_ranges_school_id_foreign"
		}),
]);

export const patientAllergies = pgTable("patient_allergies", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	type: varchar({ length: 12 }).default('drug').notNull(),
	allergen: varchar({ length: 255 }).notNull(),
	severity: varchar({ length: 12 }).default('mild').notNull(),
	reaction: varchar({ length: 255 }),
	notes: text(),
	recordedBy: bigint("recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "patient_allergies_patient_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [users.id],
			name: "patient_allergies_recorded_by_foreign"
		}),
]);

export const patientConditions = pgTable("patient_conditions", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	category: varchar({ length: 20 }).default('other').notNull(),
	name: varchar({ length: 255 }).notNull(),
	isSerious: boolean("is_serious").default(false).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	sinceYear: smallint("since_year"),
	notes: text(),
	recordedBy: bigint("recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "patient_conditions_patient_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [users.id],
			name: "patient_conditions_recorded_by_foreign"
		}),
]);

export const patientMedications = pgTable("patient_medications", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	drugName: varchar("drug_name", { length: 255 }).notNull(),
	dose: varchar({ length: 255 }),
	frequency: varchar({ length: 255 }),
	indication: varchar({ length: 255 }),
	startedOn: date("started_on"),
	isActive: boolean("is_active").default(true).notNull(),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "patient_medications_patient_id_foreign"
		}).onDelete("cascade"),
]);

export const labRequests = pgTable("lab_requests", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	requestNo: varchar("request_no", { length: 30 }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	requestedBy: bigint("requested_by", { mode: "number" }).notNull(),
	priority: varchar({ length: 10 }).default('routine').notNull(),
	clinicalNotes: text("clinical_notes"),
	status: varchar({ length: 12 }).default('requested').notNull(),
	requestedAt: timestamp("requested_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	collectedAt: timestamp("collected_at", { withTimezone: true, mode: 'string' }),
	collectedBy: bigint("collected_by", { mode: "number" }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	cancelledReason: varchar("cancelled_reason", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.status.asc().nullsLast().op("text_ops"), table.requestedAt.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.collectedBy],
			foreignColumns: [users.id],
			name: "lab_requests_collected_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "lab_requests_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.requestedBy],
			foreignColumns: [users.id],
			name: "lab_requests_requested_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "lab_requests_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "lab_requests_visit_id_foreign"
		}),
	unique("lab_requests_school_id_request_no_unique").on(table.requestNo, table.schoolId),
]);

export const medicationSchedules = pgTable("medication_schedules", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	sickbayAdmissionId: bigint("sickbay_admission_id", { mode: "number" }),
	prescriptionItemId: bigint("prescription_item_id", { mode: "number" }),
	itemId: bigint("item_id", { mode: "number" }),
	drugName: varchar("drug_name", { length: 255 }).notNull(),
	dose: varchar({ length: 255 }).notNull(),
	route: varchar({ length: 20 }).default('oral').notNull(),
	times: json().notNull(),
	startsOn: date("starts_on").notNull(),
	endsOn: date("ends_on").notNull(),
	source: varchar({ length: 12 }).default('clinic').notNull(),
	instructions: varchar({ length: 255 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdBy: bigint("created_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.sickbayAdmissionId.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "medication_schedules_created_by_foreign"
		}),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "medication_schedules_item_id_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "medication_schedules_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "medication_schedules_school_id_foreign"
		}),
]);

export const parentContacts = pgTable("parent_contacts", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	guardianId: bigint("guardian_id", { mode: "number" }),
	method: varchar({ length: 20 }).default('phone_call').notNull(),
	purpose: varchar({ length: 255 }),
	message: text(),
	outcome: varchar({ length: 255 }),
	contactedBy: bigint("contacted_by", { mode: "number" }),
	contactedAt: timestamp("contacted_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.contactedBy],
			foreignColumns: [users.id],
			name: "parent_contacts_contacted_by_foreign"
		}),
	foreignKey({
			columns: [table.guardianId],
			foreignColumns: [guardians.id],
			name: "parent_contacts_guardian_id_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "parent_contacts_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "parent_contacts_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "parent_contacts_visit_id_foreign"
		}),
]);

export const auditLogs = pgTable("audit_logs", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }),
	userId: bigint("user_id", { mode: "number" }),
	userName: varchar("user_name", { length: 255 }),
	event: varchar({ length: 40 }).notNull(),
	auditableType: varchar("auditable_type", { length: 255 }),
	auditableId: bigint("auditable_id", { mode: "number" }),
	patientId: bigint("patient_id", { mode: "number" }),
	description: varchar({ length: 500 }),
	oldValues: json("old_values"),
	newValues: json("new_values"),
	ipAddress: varchar("ip_address", { length: 45 }),
	computer: varchar({ length: 255 }),
	userAgent: varchar("user_agent", { length: 500 }),
	url: varchar({ length: 500 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index().using("btree", table.auditableType.asc().nullsLast().op("int8_ops"), table.auditableId.asc().nullsLast().op("text_ops")),
	index().using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index().using("btree", table.event.asc().nullsLast().op("text_ops")),
	index().using("btree", table.patientId.asc().nullsLast().op("int8_ops")),
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops")),
	index().using("btree", table.userId.asc().nullsLast().op("int8_ops")),
]);

export const backups = pgTable("backups", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }),
	filename: varchar({ length: 255 }).notNull(),
	path: varchar({ length: 500 }).notNull(),
	sizeBytes: bigint("size_bytes", { mode: "number" }).default(sql`'0'`).notNull(),
	type: varchar({ length: 255 }).default('manual').notNull(),
	status: varchar({ length: 255 }).default('success').notNull(),
	note: text(),
	createdBy: bigint("created_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const arms = pgTable("arms", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "arms_school_id_foreign"
		}),
]);

export const attachments = pgTable("attachments", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	attachableType: varchar("attachable_type", { length: 255 }),
	attachableId: bigint("attachable_id", { mode: "number" }),
	patientId: bigint("patient_id", { mode: "number" }),
	category: varchar({ length: 30 }).default('other').notNull(),
	title: varchar({ length: 255 }).notNull(),
	path: varchar({ length: 500 }).notNull(),
	originalName: varchar("original_name", { length: 255 }),
	mime: varchar({ length: 100 }),
	sizeBytes: bigint("size_bytes", { mode: "number" }).default(sql`'0'`).notNull(),
	uploadedBy: bigint("uploaded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.attachableType.asc().nullsLast().op("int8_ops"), table.attachableId.asc().nullsLast().op("int8_ops")),
	index().using("btree", table.patientId.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "attachments_school_id_foreign"
		}),
	foreignKey({
			columns: [table.uploadedBy],
			foreignColumns: [users.id],
			name: "attachments_uploaded_by_foreign"
		}),
]);

export const clinicalNotes = pgTable("clinical_notes", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	kind: varchar({ length: 12 }).default('nurse').notNull(),
	history: text(),
	examination: text(),
	subjective: text(),
	objective: text(),
	assessment: text(),
	plan: text(),
	authorId: bigint("author_id", { mode: "number" }).notNull(),
	amendsNoteId: bigint("amends_note_id", { mode: "number" }),
	amendmentReason: varchar("amendment_reason", { length: 255 }),
	supersededAt: timestamp("superseded_at", { withTimezone: true, mode: 'string' }),
	reviewedBy: bigint("reviewed_by", { mode: "number" }),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	reviewComment: varchar("review_comment", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.visitId.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.amendsNoteId],
			foreignColumns: [table.id],
			name: "clinical_notes_amends_note_id_foreign"
		}),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "clinical_notes_author_id_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "clinical_notes_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.reviewedBy],
			foreignColumns: [users.id],
			name: "clinical_notes_reviewed_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "clinical_notes_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "clinical_notes_visit_id_foreign"
		}),
]);

export const dosingTemplates = pgTable("dosing_templates", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	conditionName: varchar("condition_name", { length: 255 }),
	itemId: bigint("item_id", { mode: "number" }).notNull(),
	weightMinKg: numeric("weight_min_kg", { precision: 5, scale:  1 }),
	weightMaxKg: numeric("weight_max_kg", { precision: 5, scale:  1 }),
	doseQty: numeric("dose_qty", { precision: 8, scale:  2 }).notNull(),
	frequency: varchar({ length: 12 }).default('BD').notNull(),
	dosesPerDay: smallint("doses_per_day").default(sql`'2'`).notNull(),
	route: varchar({ length: 20 }).default('oral').notNull(),
	durationDays: smallint("duration_days").default(sql`'3'`).notNull(),
	instructions: varchar({ length: 255 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "dosing_templates_item_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "dosing_templates_school_id_foreign"
		}),
]);

export const dutyRosters = pgTable("duty_rosters", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	userId: bigint("user_id", { mode: "number" }).notNull(),
	dutyDate: date("duty_date").notNull(),
	shift: varchar({ length: 255 }).default('full').notNull(),
	notes: varchar({ length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("date_ops"), table.dutyDate.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "duty_rosters_school_id_foreign"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "duty_rosters_user_id_foreign"
		}),
]);

export const emergencies = pgTable("emergencies", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	emergencyNo: varchar("emergency_no", { length: 30 }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }),
	visitId: bigint("visit_id", { mode: "number" }),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'string' }).notNull(),
	eventType: varchar("event_type", { length: 24 }).default('other').notNull(),
	event: varchar({ length: 255 }).notNull(),
	location: varchar({ length: 255 }),
	actionsTaken: text("actions_taken"),
	staffPresent: text("staff_present"),
	outcome: text(),
	recordedBy: bigint("recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "emergencies_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [users.id],
			name: "emergencies_recorded_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "emergencies_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "emergencies_visit_id_foreign"
		}),
]);

export const emergencyProtocols = pgTable("emergency_protocols", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	slug: varchar({ length: 40 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	icon: varchar({ length: 30 }),
	summary: varchar({ length: 500 }),
	steps: json().notNull(),
	warningSigns: json("warning_signs"),
	doNot: json("do_not"),
	sortOrder: smallint("sort_order").default(sql`'0'`).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "emergency_protocols_school_id_foreign"
		}),
]);

export const excuseSlips = pgTable("excuse_slips", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	slipNo: varchar("slip_no", { length: 30 }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	type: varchar({ length: 20 }).default('class').notNull(),
	fromDate: date("from_date").notNull(),
	toDate: date("to_date").notNull(),
	reason: varchar({ length: 255 }),
	issuedBy: bigint("issued_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.issuedBy],
			foreignColumns: [users.id],
			name: "excuse_slips_issued_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "excuse_slips_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "excuse_slips_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "excuse_slips_visit_id_foreign"
		}),
]);

export const diagnoses = pgTable("diagnoses", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	code: varchar({ length: 12 }),
	name: varchar({ length: 255 }).notNull(),
	category: varchar({ length: 255 }),
	isCommon: boolean("is_common").default(false).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.code.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "diagnoses_school_id_foreign"
		}),
]);

export const documentVerifications = pgTable("document_verifications", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	code: varchar({ length: 16 }).notNull(),
	docType: varchar("doc_type", { length: 80 }).notNull(),
	docRef: varchar("doc_ref", { length: 60 }),
	title: varchar({ length: 160 }).notNull(),
	subject: varchar({ length: 120 }),
	summary: varchar({ length: 255 }),
	fingerprint: varchar({ length: 64 }).notNull(),
	issuedBy: bigint("issued_by", { mode: "number" }),
	issuedByName: varchar("issued_by_name", { length: 150 }),
	issuedByRole: varchar("issued_by_role", { length: 100 }),
	issuedAt: timestamp("issued_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	revokedAt: timestamp("revoked_at", { withTimezone: true, mode: 'string' }),
	revokedReason: varchar("revoked_reason", { length: 200 }),
	checks: integer().default(0).notNull(),
	lastCheckedAt: timestamp("last_checked_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.docType.asc().nullsLast().op("text_ops"), table.docRef.asc().nullsLast().op("text_ops")),
	index().using("btree", table.fingerprint.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.issuedBy],
			foreignColumns: [users.id],
			name: "document_verifications_issued_by_foreign"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "document_verifications_school_id_foreign"
		}),
	unique("document_verifications_code_unique").on(table.code),
]);

export const homeMedicines = pgTable("home_medicines", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	strength: varchar({ length: 255 }),
	unit: varchar({ length: 20 }).default('tablet').notNull(),
	quantityReceived: numeric("quantity_received", { precision: 10, scale:  2 }).default('0').notNull(),
	quantityRemaining: numeric("quantity_remaining", { precision: 10, scale:  2 }).default('0').notNull(),
	parentInstructions: text("parent_instructions"),
	receivedOn: date("received_on").notNull(),
	receivedFrom: varchar("received_from", { length: 255 }),
	expiresOn: date("expires_on"),
	storageLocation: varchar("storage_location", { length: 255 }),
	status: varchar({ length: 12 }).default('stored').notNull(),
	receivedBy: bigint("received_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "home_medicines_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.receivedBy],
			foreignColumns: [users.id],
			name: "home_medicines_received_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "home_medicines_school_id_foreign"
		}),
]);

export const hospitals = pgTable("hospitals", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	type: varchar({ length: 16 }).default('hospital').notNull(),
	specialties: varchar({ length: 255 }),
	address: text(),
	phone: varchar({ length: 255 }),
	altPhone: varchar("alt_phone", { length: 255 }),
	email: varchar({ length: 255 }),
	contactPerson: varchar("contact_person", { length: 255 }),
	distanceKm: numeric("distance_km", { precision: 6, scale:  1 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "hospitals_school_id_foreign"
		}),
]);

export const hostels = pgTable("hostels", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	gender: varchar({ length: 255 }).default('mixed').notNull(),
	capacity: smallint(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "hostels_school_id_foreign"
		}),
]);

export const houses = pgTable("houses", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	colour: varchar({ length: 255 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "houses_school_id_foreign"
		}),
]);

export const immunisations = pgTable("immunisations", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	vaccineId: bigint("vaccine_id", { mode: "number" }).notNull(),
	campaignId: bigint("campaign_id", { mode: "number" }),
	doseNumber: smallint("dose_number").default(sql`'1'`).notNull(),
	givenOn: date("given_on").notNull(),
	batchNo: varchar("batch_no", { length: 60 }),
	site: varchar({ length: 30 }),
	givenBy: bigint("given_by", { mode: "number" }),
	givenByName: varchar("given_by_name", { length: 255 }),
	source: varchar({ length: 12 }).default('clinic').notNull(),
	nextDueOn: date("next_due_on"),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.patientId.asc().nullsLast().op("int8_ops"), table.vaccineId.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.campaignId],
			foreignColumns: [vaccinationCampaigns.id],
			name: "immunisations_campaign_id_foreign"
		}),
	foreignKey({
			columns: [table.givenBy],
			foreignColumns: [users.id],
			name: "immunisations_given_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "immunisations_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "immunisations_school_id_foreign"
		}),
	foreignKey({
			columns: [table.vaccineId],
			foreignColumns: [vaccines.id],
			name: "immunisations_vaccine_id_foreign"
		}),
]);

export const incidents = pgTable("incidents", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	incidentNo: varchar("incident_no", { length: 30 }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }),
	visitId: bigint("visit_id", { mode: "number" }),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'string' }).notNull(),
	type: varchar({ length: 20 }).default('other').notNull(),
	location: varchar({ length: 255 }).notNull(),
	activity: varchar({ length: 255 }),
	severity: varchar({ length: 12 }).default('minor').notNull(),
	description: text().notNull(),
	witnesses: text(),
	actionTaken: text("action_taken"),
	reportedBy: bigint("reported_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "incidents_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.reportedBy],
			foreignColumns: [users.id],
			name: "incidents_reported_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "incidents_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "incidents_visit_id_foreign"
		}),
]);

export const firstAidKits = pgTable("first_aid_kits", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	location: varchar({ length: 255 }).notNull(),
	custodian: varchar({ length: 255 }),
	lastCheckedOn: date("last_checked_on"),
	status: varchar({ length: 16 }).default('ok').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "first_aid_kits_school_id_foreign"
		}),
]);

export const items = pgTable("items", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	type: varchar({ length: 12 }).default('drug').notNull(),
	genericName: varchar("generic_name", { length: 255 }).notNull(),
	brandName: varchar("brand_name", { length: 255 }),
	form: varchar({ length: 20 }),
	strength: varchar({ length: 60 }),
	unit: varchar({ length: 20 }).default('piece').notNull(),
	category: varchar({ length: 60 }),
	drugClass: varchar("drug_class", { length: 60 }),
	strengthMg: numeric("strength_mg", { precision: 10, scale:  3 }),
	maxSingleMgPerKg: numeric("max_single_mg_per_kg", { precision: 8, scale:  2 }),
	maxDailyMgPerKg: numeric("max_daily_mg_per_kg", { precision: 8, scale:  2 }),
	reorderLevel: numeric("reorder_level", { precision: 12, scale:  2 }).default('0').notNull(),
	trackExpiry: boolean("track_expiry").default(true).notNull(),
	unitCost: numeric("unit_cost", { precision: 12, scale:  2 }).default('0').notNull(),
	shelfLocation: varchar("shelf_location", { length: 255 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("text_ops"), table.type.asc().nullsLast().op("text_ops"), table.genericName.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "items_school_id_foreign"
		}),
]);

export const firstAidRestocks = pgTable("first_aid_restocks", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	firstAidKitId: bigint("first_aid_kit_id", { mode: "number" }).notNull(),
	restockedOn: date("restocked_on").notNull(),
	notes: text(),
	restockedBy: bigint("restocked_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.firstAidKitId],
			foreignColumns: [firstAidKits.id],
			name: "first_aid_restocks_first_aid_kit_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.restockedBy],
			foreignColumns: [users.id],
			name: "first_aid_restocks_restocked_by_foreign"
		}),
]);

export const rapidTests = pgTable("rapid_tests", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	test: varchar({ length: 30 }).notNull(),
	result: varchar({ length: 20 }),
	resultValue: varchar("result_value", { length: 255 }),
	notes: varchar({ length: 255 }),
	performedBy: bigint("performed_by", { mode: "number" }),
	performedAt: timestamp("performed_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "rapid_tests_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.performedBy],
			foreignColumns: [users.id],
			name: "rapid_tests_performed_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "rapid_tests_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "rapid_tests_visit_id_foreign"
		}),
]);

export const referrals = pgTable("referrals", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	referralNo: varchar("referral_no", { length: 30 }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	hospitalId: bigint("hospital_id", { mode: "number" }).notNull(),
	urgency: varchar({ length: 12 }).default('urgent').notNull(),
	reason: text().notNull(),
	findings: text(),
	treatmentGiven: text("treatment_given"),
	referredBy: bigint("referred_by", { mode: "number" }),
	referredAt: timestamp("referred_at", { withTimezone: true, mode: 'string' }).notNull(),
	transport: varchar({ length: 20 }),
	escortUserId: bigint("escort_user_id", { mode: "number" }),
	escortName: varchar("escort_name", { length: 255 }),
	departedAt: timestamp("departed_at", { withTimezone: true, mode: 'string' }),
	parentNotified: boolean("parent_notified").default(false).notNull(),
	parentNotifiedAt: timestamp("parent_notified_at", { withTimezone: true, mode: 'string' }),
	parentNotifiedHow: varchar("parent_notified_how", { length: 255 }),
	parentNotifiedBy: bigint("parent_notified_by", { mode: "number" }),
	status: varchar({ length: 12 }).default('pending').notNull(),
	hospitalDiagnosis: text("hospital_diagnosis"),
	hospitalTreatment: text("hospital_treatment"),
	admittedOn: date("admitted_on"),
	dischargedOn: date("discharged_on"),
	returnedOn: date("returned_on"),
	followUpInstructions: text("follow_up_instructions"),
	resultRecordedBy: bigint("result_recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.escortUserId],
			foreignColumns: [users.id],
			name: "referrals_escort_user_id_foreign"
		}),
	foreignKey({
			columns: [table.hospitalId],
			foreignColumns: [hospitals.id],
			name: "referrals_hospital_id_foreign"
		}),
	foreignKey({
			columns: [table.parentNotifiedBy],
			foreignColumns: [users.id],
			name: "referrals_parent_notified_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "referrals_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.referredBy],
			foreignColumns: [users.id],
			name: "referrals_referred_by_foreign"
		}),
	foreignKey({
			columns: [table.resultRecordedBy],
			foreignColumns: [users.id],
			name: "referrals_result_recorded_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "referrals_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "referrals_visit_id_foreign"
		}),
]);

export const requisitionLines = pgTable("requisition_lines", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	requisitionId: bigint("requisition_id", { mode: "number" }).notNull(),
	itemId: bigint("item_id", { mode: "number" }),
	description: varchar({ length: 255 }).notNull(),
	quantity: numeric({ precision: 12, scale:  2 }).notNull(),
	unitCost: numeric("unit_cost", { precision: 12, scale:  2 }).default('0').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "requisition_lines_item_id_foreign"
		}),
	foreignKey({
			columns: [table.requisitionId],
			foreignColumns: [requisitions.id],
			name: "requisition_lines_requisition_id_foreign"
		}).onDelete("cascade"),
]);

export const sequences = pgTable("sequences", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	value: bigint({ mode: "number" }).default(sql`'0'`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "sequences_school_id_foreign"
		}),
	unique("sequences_school_id_name_unique").on(table.name, table.schoolId),
]);

export const prescriptions = pgTable("prescriptions", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	rxNo: varchar("rx_no", { length: 30 }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	prescribedBy: bigint("prescribed_by", { mode: "number" }).notNull(),
	status: varchar({ length: 12 }).default('pending').notNull(),
	notes: text(),
	weightKg: numeric("weight_kg", { precision: 5, scale:  1 }),
	allergyOverrideReason: text("allergy_override_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.status.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "prescriptions_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.prescribedBy],
			foreignColumns: [users.id],
			name: "prescriptions_prescribed_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "prescriptions_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "prescriptions_visit_id_foreign"
		}),
]);

export const patients = pgTable("patients", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	clinicNo: varchar("clinic_no", { length: 30 }).notNull(),
	type: varchar({ length: 20 }).default('student').notNull(),
	admissionNo: varchar("admission_no", { length: 40 }),
	staffNo: varchar("staff_no", { length: 40 }),
	firstName: varchar("first_name", { length: 255 }).notNull(),
	lastName: varchar("last_name", { length: 255 }).notNull(),
	otherNames: varchar("other_names", { length: 255 }),
	photoPath: varchar("photo_path", { length: 255 }),
	dateOfBirth: date("date_of_birth"),
	gender: varchar({ length: 10 }),
	schoolClassId: bigint("school_class_id", { mode: "number" }),
	armId: bigint("arm_id", { mode: "number" }),
	houseId: bigint("house_id", { mode: "number" }),
	hostelId: bigint("hostel_id", { mode: "number" }),
	residence: varchar({ length: 12 }).default('day').notNull(),
	admissionSessionId: bigint("admission_session_id", { mode: "number" }),
	phone: varchar({ length: 255 }),
	address: text(),
	bloodGroup: varchar("blood_group", { length: 5 }),
	genotype: varchar({ length: 5 }),
	heightCm: numeric("height_cm", { precision: 5, scale:  1 }),
	weightKg: numeric("weight_kg", { precision: 5, scale:  1 }),
	disabilities: text(),
	specialNeeds: text("special_needs"),
	hasAlert: boolean("has_alert").default(false).notNull(),
	status: varchar({ length: 20 }).default('active').notNull(),
	archivedAt: timestamp("archived_at", { withTimezone: true, mode: 'string' }),
	archiveReason: varchar("archive_reason", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.admissionNo.asc().nullsLast().op("int8_ops")),
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.lastName.asc().nullsLast().op("int8_ops"), table.firstName.asc().nullsLast().op("text_ops")),
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.status.asc().nullsLast().op("int8_ops"), table.schoolClassId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.admissionSessionId],
			foreignColumns: [academicSessions.id],
			name: "patients_admission_session_id_foreign"
		}),
	foreignKey({
			columns: [table.armId],
			foreignColumns: [arms.id],
			name: "patients_arm_id_foreign"
		}),
	foreignKey({
			columns: [table.hostelId],
			foreignColumns: [hostels.id],
			name: "patients_hostel_id_foreign"
		}),
	foreignKey({
			columns: [table.houseId],
			foreignColumns: [houses.id],
			name: "patients_house_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolClassId],
			foreignColumns: [schoolClasses.id],
			name: "patients_school_class_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "patients_school_id_foreign"
		}),
	unique("patients_school_id_clinic_no_unique").on(table.clinicNo, table.schoolId),
]);

export const schools = pgTable("schools", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	name: varchar({ length: 255 }).notNull(),
	shortName: varchar("short_name", { length: 255 }),
	motto: varchar({ length: 255 }),
	address: text(),
	phone: varchar({ length: 255 }),
	email: varchar({ length: 255 }),
	website: varchar({ length: 255 }),
	logoPath: varchar("logo_path", { length: 255 }),
	principalName: varchar("principal_name", { length: 255 }),
	letterheadNote: text("letterhead_note"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
});

export const prescriptionItems = pgTable("prescription_items", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	prescriptionId: bigint("prescription_id", { mode: "number" }).notNull(),
	itemId: bigint("item_id", { mode: "number" }).notNull(),
	doseQty: numeric("dose_qty", { precision: 8, scale:  2 }).notNull(),
	frequency: varchar({ length: 12 }).default('BD').notNull(),
	dosesPerDay: smallint("doses_per_day").default(sql`'2'`).notNull(),
	route: varchar({ length: 20 }).default('oral').notNull(),
	durationDays: smallint("duration_days").default(sql`'3'`).notNull(),
	quantity: numeric({ precision: 12, scale:  2 }).notNull(),
	quantityDispensed: numeric("quantity_dispensed", { precision: 12, scale:  2 }).default('0').notNull(),
	instructions: varchar({ length: 255 }),
	warnings: json(),
	status: varchar({ length: 12 }).default('pending').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "prescription_items_item_id_foreign"
		}),
	foreignKey({
			columns: [table.prescriptionId],
			foreignColumns: [prescriptions.id],
			name: "prescription_items_prescription_id_foreign"
		}).onDelete("cascade"),
]);

export const permissions = pgTable("permissions", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	key: varchar({ length: 255 }).notNull(),
	group: varchar({ length: 255 }).notNull(),
	label: varchar({ length: 255 }).notNull(),
	description: varchar({ length: 255 }),
}, (table) => [
	unique("permissions_key_unique").on(table.key),
]);

export const requisitions = pgTable("requisitions", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	requisitionNo: varchar("requisition_no", { length: 30 }).notNull(),
	status: varchar({ length: 12 }).default('draft').notNull(),
	requestedBy: bigint("requested_by", { mode: "number" }),
	requestedOn: date("requested_on").notNull(),
	neededBy: date("needed_by"),
	justification: text(),
	decidedBy: bigint("decided_by", { mode: "number" }),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	decisionNote: text("decision_note"),
	estimatedTotal: numeric("estimated_total", { precision: 14, scale:  2 }).default('0').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.decidedBy],
			foreignColumns: [users.id],
			name: "requisitions_decided_by_foreign"
		}),
	foreignKey({
			columns: [table.requestedBy],
			foreignColumns: [users.id],
			name: "requisitions_requested_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "requisitions_school_id_foreign"
		}),
]);

export const sickbayObservations = pgTable("sickbay_observations", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	sickbayAdmissionId: bigint("sickbay_admission_id", { mode: "number" }).notNull(),
	vitalId: bigint("vital_id", { mode: "number" }),
	observedAt: timestamp("observed_at", { withTimezone: true, mode: 'string' }).notNull(),
	meal: varchar({ length: 12 }),
	fluidIntakeMl: smallint("fluid_intake_ml"),
	urineOutputMl: smallint("urine_output_ml"),
	notes: text(),
	recordedBy: bigint("recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [users.id],
			name: "sickbay_observations_recorded_by_foreign"
		}),
	foreignKey({
			columns: [table.sickbayAdmissionId],
			foreignColumns: [sickbayAdmissions.id],
			name: "sickbay_observations_sickbay_admission_id_foreign"
		}).onDelete("cascade"),
]);

export const stockReceipts = pgTable("stock_receipts", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	receiptNo: varchar("receipt_no", { length: 30 }).notNull(),
	supplierId: bigint("supplier_id", { mode: "number" }),
	invoiceNo: varchar("invoice_no", { length: 255 }),
	receivedOn: date("received_on").notNull(),
	totalCost: numeric("total_cost", { precision: 14, scale:  2 }).default('0').notNull(),
	notes: text(),
	receivedBy: bigint("received_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.receivedBy],
			foreignColumns: [users.id],
			name: "stock_receipts_received_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "stock_receipts_school_id_foreign"
		}),
	foreignKey({
			columns: [table.supplierId],
			foreignColumns: [suppliers.id],
			name: "stock_receipts_supplier_id_foreign"
		}),
]);

export const stocktakeLines = pgTable("stocktake_lines", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	stocktakeId: bigint("stocktake_id", { mode: "number" }).notNull(),
	itemId: bigint("item_id", { mode: "number" }).notNull(),
	batchId: bigint("batch_id", { mode: "number" }),
	systemQty: numeric("system_qty", { precision: 12, scale:  2 }).notNull(),
	countedQty: numeric("counted_qty", { precision: 12, scale:  2 }),
	variance: numeric({ precision: 12, scale:  2 }),
	unitCost: numeric("unit_cost", { precision: 12, scale:  2 }).default('0').notNull(),
	note: varchar({ length: 255 }),
}, (table) => [
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [stockBatches.id],
			name: "stocktake_lines_batch_id_foreign"
		}),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "stocktake_lines_item_id_foreign"
		}),
	foreignKey({
			columns: [table.stocktakeId],
			foreignColumns: [stocktakes.id],
			name: "stocktake_lines_stocktake_id_foreign"
		}).onDelete("cascade"),
]);

export const suppliers = pgTable("suppliers", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	contactPerson: varchar("contact_person", { length: 255 }),
	phone: varchar({ length: 255 }),
	email: varchar({ length: 255 }),
	address: text(),
	notes: text(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "suppliers_school_id_foreign"
		}),
]);

export const terms = pgTable("terms", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	academicSessionId: bigint("academic_session_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	startsOn: date("starts_on").notNull(),
	endsOn: date("ends_on").notNull(),
	isCurrent: boolean("is_current").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.academicSessionId],
			foreignColumns: [academicSessions.id],
			name: "terms_academic_session_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "terms_school_id_foreign"
		}),
]);

export const stockMovements = pgTable("stock_movements", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	itemId: bigint("item_id", { mode: "number" }).notNull(),
	batchId: bigint("batch_id", { mode: "number" }),
	type: varchar({ length: 16 }).notNull(),
	quantity: numeric({ precision: 12, scale:  2 }).notNull(),
	balanceAfter: numeric("balance_after", { precision: 12, scale:  2 }),
	reason: varchar({ length: 255 }),
	referenceType: varchar("reference_type", { length: 255 }),
	referenceId: bigint("reference_id", { mode: "number" }),
	userId: bigint("user_id", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index().using("btree", table.itemId.asc().nullsLast().op("int8_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.type.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [stockBatches.id],
			name: "stock_movements_batch_id_foreign"
		}),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "stock_movements_item_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "stock_movements_school_id_foreign"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "stock_movements_user_id_foreign"
		}),
]);

export const stockBatches = pgTable("stock_batches", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	itemId: bigint("item_id", { mode: "number" }).notNull(),
	stockReceiptId: bigint("stock_receipt_id", { mode: "number" }),
	supplierId: bigint("supplier_id", { mode: "number" }),
	batchNo: varchar("batch_no", { length: 60 }).notNull(),
	manufacturedOn: date("manufactured_on"),
	expiresOn: date("expires_on"),
	quantityReceived: numeric("quantity_received", { precision: 12, scale:  2 }).notNull(),
	quantityRemaining: numeric("quantity_remaining", { precision: 12, scale:  2 }).notNull(),
	unitCost: numeric("unit_cost", { precision: 12, scale:  2 }).default('0').notNull(),
	isQuarantined: boolean("is_quarantined").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.itemId.asc().nullsLast().op("date_ops"), table.expiresOn.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "stock_batches_item_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "stock_batches_school_id_foreign"
		}),
	foreignKey({
			columns: [table.stockReceiptId],
			foreignColumns: [stockReceipts.id],
			name: "stock_batches_stock_receipt_id_foreign"
		}),
	foreignKey({
			columns: [table.supplierId],
			foreignColumns: [suppliers.id],
			name: "stock_batches_supplier_id_foreign"
		}),
]);

export const users = pgTable("users", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	roleId: bigint("role_id", { mode: "number" }),
	name: varchar({ length: 255 }).notNull(),
	email: varchar({ length: 255 }).notNull(),
	phone: varchar({ length: 255 }),
	jobTitle: varchar("job_title", { length: 255 }),
	status: varchar({ length: 255 }).default('active').notNull(),
	mustChangePassword: boolean("must_change_password").default(false).notNull(),
	passwordChangedAt: timestamp("password_changed_at", { withTimezone: true, mode: 'string' }),
	lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: 'string' }),
	lastLoginIp: varchar("last_login_ip", { length: 45 }),
	failedLoginAttempts: smallint("failed_login_attempts").default(sql`'0'`).notNull(),
	lockedUntil: timestamp("locked_until", { withTimezone: true, mode: 'string' }),
	assignedClassId: bigint("assigned_class_id", { mode: "number" }),
	assignedHouseId: bigint("assigned_house_id", { mode: "number" }),
	authUserId: uuid("auth_user_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.assignedClassId],
			foreignColumns: [schoolClasses.id],
			name: "users_assigned_class_id_foreign"
		}),
	foreignKey({
			columns: [table.assignedHouseId],
			foreignColumns: [houses.id],
			name: "users_assigned_house_id_foreign"
		}),
	foreignKey({
			columns: [table.roleId],
			foreignColumns: [roles.id],
			name: "users_role_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "users_school_id_foreign"
		}),
	foreignKey({
			columns: [table.authUserId],
			foreignColumns: [table.id],
			name: "users_auth_user_id_fkey"
		}).onDelete("set null"),
	unique("users_email_unique").on(table.email),
	unique("users_auth_user_id_unique").on(table.authUserId),
]);

export const settings = pgTable("settings", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	key: varchar({ length: 255 }).notNull(),
	value: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "settings_school_id_foreign"
		}),
	unique("settings_school_id_key_unique").on(table.key, table.schoolId),
]);

export const shiftHandovers = pgTable("shift_handovers", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	shift: varchar({ length: 10 }).default('day').notNull(),
	handoverAt: timestamp("handover_at", { withTimezone: true, mode: 'string' }).notNull(),
	notes: text().notNull(),
	pendingTasks: text("pending_tasks"),
	fromUserId: bigint("from_user_id", { mode: "number" }).notNull(),
	acknowledgedBy: bigint("acknowledged_by", { mode: "number" }),
	acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.acknowledgedBy],
			foreignColumns: [users.id],
			name: "shift_handovers_acknowledged_by_foreign"
		}),
	foreignKey({
			columns: [table.fromUserId],
			foreignColumns: [users.id],
			name: "shift_handovers_from_user_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "shift_handovers_school_id_foreign"
		}),
]);

export const stocktakes = pgTable("stocktakes", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	reference: varchar({ length: 30 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	countedOn: date("counted_on").notNull(),
	status: varchar({ length: 12 }).default('draft').notNull(),
	notes: text(),
	createdBy: bigint("created_by", { mode: "number" }),
	finalisedBy: bigint("finalised_by", { mode: "number" }),
	finalisedAt: timestamp("finalised_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "stocktakes_created_by_foreign"
		}),
	foreignKey({
			columns: [table.finalisedBy],
			foreignColumns: [users.id],
			name: "stocktakes_finalised_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "stocktakes_school_id_foreign"
		}),
]);

export const treatments = pgTable("treatments", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	type: varchar({ length: 24 }).default('other').notNull(),
	description: varchar({ length: 255 }).notNull(),
	givenBy: bigint("given_by", { mode: "number" }),
	givenAt: timestamp("given_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.givenBy],
			foreignColumns: [users.id],
			name: "treatments_given_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "treatments_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "treatments_school_id_foreign"
		}),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "treatments_visit_id_foreign"
		}),
]);

export const vaccinationCampaigns = pgTable("vaccination_campaigns", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	vaccineId: bigint("vaccine_id", { mode: "number" }).notNull(),
	campaignDate: date("campaign_date").notNull(),
	targetGroup: varchar("target_group", { length: 255 }),
	status: varchar({ length: 12 }).default('planned').notNull(),
	notes: text(),
	createdBy: bigint("created_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "vaccination_campaigns_created_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "vaccination_campaigns_school_id_foreign"
		}),
	foreignKey({
			columns: [table.vaccineId],
			foreignColumns: [vaccines.id],
			name: "vaccination_campaigns_vaccine_id_foreign"
		}),
]);

export const visits = pgTable("visits", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	visitNo: varchar("visit_no", { length: 30 }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	academicSessionId: bigint("academic_session_id", { mode: "number" }),
	termId: bigint("term_id", { mode: "number" }),
	arrivedAt: timestamp("arrived_at", { withTimezone: true, mode: 'string' }).notNull(),
	sentBy: varchar("sent_by", { length: 20 }).default('self').notNull(),
	sentByName: varchar("sent_by_name", { length: 255 }),
	priority: varchar({ length: 12 }).default('routine').notNull(),
	status: varchar({ length: 20 }).default('waiting').notNull(),
	complaint: varchar({ length: 255 }).notNull(),
	complaintDetails: text("complaint_details"),
	restrictedCategory: varchar("restricted_category", { length: 40 }),
	calledAt: timestamp("called_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	attendedBy: bigint("attended_by", { mode: "number" }),
	outcome: varchar({ length: 24 }),
	outcomeNotes: text("outcome_notes"),
	followUpDate: date("follow_up_date"),
	followUpNotes: varchar("follow_up_notes", { length: 255 }),
	followUpDoneAt: timestamp("follow_up_done_at", { withTimezone: true, mode: 'string' }),
	createdBy: bigint("created_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.patientId.asc().nullsLast().op("timestamptz_ops"), table.arrivedAt.asc().nullsLast().op("timestamptz_ops")),
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.arrivedAt.asc().nullsLast().op("int8_ops")),
	index().using("btree", table.schoolId.asc().nullsLast().op("int8_ops"), table.status.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.academicSessionId],
			foreignColumns: [academicSessions.id],
			name: "visits_academic_session_id_foreign"
		}),
	foreignKey({
			columns: [table.attendedBy],
			foreignColumns: [users.id],
			name: "visits_attended_by_foreign"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "visits_created_by_foreign"
		}),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "visits_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "visits_school_id_foreign"
		}),
	foreignKey({
			columns: [table.termId],
			foreignColumns: [terms.id],
			name: "visits_term_id_foreign"
		}),
	unique("visits_school_id_visit_no_unique").on(table.schoolId, table.visitNo),
]);

export const vaccines = pgTable("vaccines", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	disease: varchar({ length: 255 }),
	dosesRequired: smallint("doses_required").default(sql`'1'`).notNull(),
	intervalDays: smallint("interval_days"),
	isRoutine: boolean("is_routine").default(true).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "vaccines_school_id_foreign"
		}),
]);

export const vitals = pgTable("vitals", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	visitId: bigint("visit_id", { mode: "number" }),
	sickbayAdmissionId: bigint("sickbay_admission_id", { mode: "number" }),
	recordedAt: timestamp("recorded_at", { withTimezone: true, mode: 'string' }).notNull(),
	temperatureC: numeric("temperature_c", { precision: 4, scale:  1 }),
	systolic: smallint(),
	diastolic: smallint(),
	pulse: smallint(),
	respRate: smallint("resp_rate"),
	spo2: smallint(),
	weightKg: numeric("weight_kg", { precision: 5, scale:  1 }),
	heightCm: numeric("height_cm", { precision: 5, scale:  1 }),
	glucoseMgdl: numeric("glucose_mgdl", { precision: 5, scale:  1 }),
	painScore: smallint("pain_score"),
	flags: json(),
	notes: varchar({ length: 255 }),
	recordedBy: bigint("recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index().using("btree", table.patientId.asc().nullsLast().op("timestamptz_ops"), table.recordedAt.asc().nullsLast().op("timestamptz_ops")),
	index().using("btree", table.sickbayAdmissionId.asc().nullsLast().op("int8_ops")),
	index().using("btree", table.visitId.asc().nullsLast().op("int8_ops")),
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "vitals_patient_id_foreign"
		}),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [users.id],
			name: "vitals_recorded_by_foreign"
		}),
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "vitals_school_id_foreign"
		}),
]);

export const academicSessions = pgTable("academic_sessions", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	startsOn: date("starts_on"),
	endsOn: date("ends_on"),
	isCurrent: boolean("is_current").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "academic_sessions_school_id_foreign"
		}),
]);

export const wards = pgTable("wards", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	schoolId: bigint("school_id", { mode: "number" }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	gender: varchar({ length: 10 }).default('mixed').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.schoolId],
			foreignColumns: [schools.id],
			name: "wards_school_id_foreign"
		}),
]);

export const consents = pgTable("consents", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	patientId: bigint("patient_id", { mode: "number" }).notNull(),
	type: varchar({ length: 20 }).notNull(),
	isGranted: boolean("is_granted").default(true).notNull(),
	signedBy: varchar("signed_by", { length: 255 }),
	signedOn: date("signed_on"),
	notes: text(),
	recordedBy: bigint("recorded_by", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.patientId],
			foreignColumns: [patients.id],
			name: "consents_patient_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [users.id],
			name: "consents_recorded_by_foreign"
		}),
]);

export const firstAidKitItems = pgTable("first_aid_kit_items", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	firstAidKitId: bigint("first_aid_kit_id", { mode: "number" }).notNull(),
	itemId: bigint("item_id", { mode: "number" }),
	name: varchar({ length: 255 }).notNull(),
	expectedQty: smallint("expected_qty").default(sql`'1'`).notNull(),
	currentQty: smallint("current_qty").default(sql`'0'`).notNull(),
	expiresOn: date("expires_on"),
}, (table) => [
	foreignKey({
			columns: [table.firstAidKitId],
			foreignColumns: [firstAidKits.id],
			name: "first_aid_kit_items_first_aid_kit_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [items.id],
			name: "first_aid_kit_items_item_id_foreign"
		}),
]);

export const labRequestItems = pgTable("lab_request_items", {
	id: bigserial({ mode: "number" }).primaryKey().notNull(),
	labRequestId: bigint("lab_request_id", { mode: "number" }).notNull(),
	labTestId: bigint("lab_test_id", { mode: "number" }).notNull(),
	resultValue: varchar("result_value", { length: 500 }),
	resultNumeric: numeric("result_numeric", { precision: 12, scale:  3 }),
	flag: varchar({ length: 10 }),
	comment: varchar({ length: 500 }),
	resultedBy: bigint("resulted_by", { mode: "number" }),
	resultedAt: timestamp("resulted_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.labRequestId],
			foreignColumns: [labRequests.id],
			name: "lab_request_items_lab_request_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.labTestId],
			foreignColumns: [labTests.id],
			name: "lab_request_items_lab_test_id_foreign"
		}),
	foreignKey({
			columns: [table.resultedBy],
			foreignColumns: [users.id],
			name: "lab_request_items_resulted_by_foreign"
		}),
	unique("lab_items_request_test_unique").on(table.labRequestId, table.labTestId),
]);

export const userRestrictedAccess = pgTable("user_restricted_access", {
	userId: bigint("user_id", { mode: "number" }).notNull(),
	category: varchar({ length: 255 }).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_restricted_access_user_id_foreign"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.category, table.userId], name: "user_restricted_access_pkey"}),
]);

export const permissionRole = pgTable("permission_role", {
	roleId: bigint("role_id", { mode: "number" }).notNull(),
	permissionId: bigint("permission_id", { mode: "number" }).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.permissionId],
			foreignColumns: [permissions.id],
			name: "permission_role_permission_id_foreign"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.roleId],
			foreignColumns: [roles.id],
			name: "permission_role_role_id_foreign"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.permissionId, table.roleId], name: "permission_role_pkey"}),
]);
