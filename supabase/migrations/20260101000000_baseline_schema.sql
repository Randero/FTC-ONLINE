-- School Clinic: baseline schema.
-- Generated from the working PHP system's migrations (same tables, columns, keys and indexes), with these changes:
--   * Laravel-only tables removed (cache, jobs, sessions, migrations, password reset)
--   * public.users has no password: sign-in is handled by Supabase Auth, linked through users.auth_user_id
--   * every time stamp is timestamptz

-- Dumped from database version 18.2
-- Dumped by pg_dump version 18.2




CREATE TABLE public.academic_sessions (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    starts_on date,
    ends_on date,
    is_current boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.academic_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.academic_sessions_id_seq OWNED BY public.academic_sessions.id;


CREATE TABLE public.arms (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.arms_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.arms_id_seq OWNED BY public.arms.id;


CREATE TABLE public.attachments (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    attachable_type character varying(255),
    attachable_id bigint,
    patient_id bigint,
    category character varying(30) DEFAULT 'other'::character varying NOT NULL,
    title character varying(255) NOT NULL,
    path character varying(500) NOT NULL,
    original_name character varying(255),
    mime character varying(100),
    size_bytes bigint DEFAULT '0'::bigint NOT NULL,
    uploaded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.attachments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.attachments_id_seq OWNED BY public.attachments.id;


CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    school_id bigint,
    user_id bigint,
    user_name character varying(255),
    event character varying(40) NOT NULL,
    auditable_type character varying(255),
    auditable_id bigint,
    patient_id bigint,
    description character varying(500),
    old_values json,
    new_values json,
    ip_address character varying(45),
    computer character varying(255),
    user_agent character varying(500),
    url character varying(500),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


CREATE SEQUENCE public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


CREATE TABLE public.backups (
    id bigint NOT NULL,
    school_id bigint,
    filename character varying(255) NOT NULL,
    path character varying(500) NOT NULL,
    size_bytes bigint DEFAULT '0'::bigint NOT NULL,
    type character varying(255) DEFAULT 'manual'::character varying NOT NULL,
    status character varying(255) DEFAULT 'success'::character varying NOT NULL,
    note text,
    created_by bigint,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


CREATE SEQUENCE public.backups_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.backups_id_seq OWNED BY public.backups.id;


CREATE TABLE public.beds (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    ward_id bigint NOT NULL,
    label character varying(255) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.beds_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.beds_id_seq OWNED BY public.beds.id;


CREATE TABLE public.clinical_notes (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    visit_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    kind character varying(12) DEFAULT 'nurse'::character varying NOT NULL,
    history text,
    examination text,
    subjective text,
    objective text,
    assessment text,
    plan text,
    author_id bigint NOT NULL,
    amends_note_id bigint,
    amendment_reason character varying(255),
    superseded_at timestamp with time zone,
    reviewed_by bigint,
    reviewed_at timestamp with time zone,
    review_comment character varying(255),
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.clinical_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.clinical_notes_id_seq OWNED BY public.clinical_notes.id;


CREATE TABLE public.complaints (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.complaints_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.complaints_id_seq OWNED BY public.complaints.id;


CREATE TABLE public.consents (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    type character varying(20) NOT NULL,
    is_granted boolean DEFAULT true NOT NULL,
    signed_by character varying(255),
    signed_on date,
    notes text,
    recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.consents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.consents_id_seq OWNED BY public.consents.id;


CREATE TABLE public.diagnoses (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    code character varying(12),
    name character varying(255) NOT NULL,
    category character varying(255),
    is_common boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.diagnoses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.diagnoses_id_seq OWNED BY public.diagnoses.id;


CREATE TABLE public.dispensings (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    prescription_item_id bigint,
    patient_id bigint NOT NULL,
    visit_id bigint,
    item_id bigint NOT NULL,
    batch_id bigint NOT NULL,
    quantity numeric(12,2) NOT NULL,
    dispensed_by bigint NOT NULL,
    dispensed_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.dispensings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.dispensings_id_seq OWNED BY public.dispensings.id;


CREATE TABLE public.document_verifications (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    code character varying(16) NOT NULL,
    doc_type character varying(80) NOT NULL,
    doc_ref character varying(60),
    title character varying(160) NOT NULL,
    subject character varying(120),
    summary character varying(255),
    fingerprint character varying(64) NOT NULL,
    issued_by bigint,
    issued_by_name character varying(150),
    issued_by_role character varying(100),
    issued_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    revoked_at timestamp with time zone,
    revoked_reason character varying(200),
    checks integer DEFAULT 0 NOT NULL,
    last_checked_at timestamp with time zone,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.document_verifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.document_verifications_id_seq OWNED BY public.document_verifications.id;


CREATE TABLE public.dosing_templates (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    condition_name character varying(255),
    item_id bigint NOT NULL,
    weight_min_kg numeric(5,1),
    weight_max_kg numeric(5,1),
    dose_qty numeric(8,2) NOT NULL,
    frequency character varying(12) DEFAULT 'BD'::character varying NOT NULL,
    doses_per_day smallint DEFAULT '2'::smallint NOT NULL,
    route character varying(20) DEFAULT 'oral'::character varying NOT NULL,
    duration_days smallint DEFAULT '3'::smallint NOT NULL,
    instructions character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.dosing_templates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.dosing_templates_id_seq OWNED BY public.dosing_templates.id;


CREATE TABLE public.duty_rosters (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    user_id bigint NOT NULL,
    duty_date date NOT NULL,
    shift character varying(255) DEFAULT 'full'::character varying NOT NULL,
    notes character varying(255),
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.duty_rosters_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.duty_rosters_id_seq OWNED BY public.duty_rosters.id;


CREATE TABLE public.emergencies (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    emergency_no character varying(30) NOT NULL,
    patient_id bigint,
    visit_id bigint,
    occurred_at timestamp with time zone NOT NULL,
    event_type character varying(24) DEFAULT 'other'::character varying NOT NULL,
    event character varying(255) NOT NULL,
    location character varying(255),
    actions_taken text,
    staff_present text,
    outcome text,
    recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.emergencies_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.emergencies_id_seq OWNED BY public.emergencies.id;


CREATE TABLE public.emergency_protocols (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    slug character varying(40) NOT NULL,
    title character varying(255) NOT NULL,
    icon character varying(30),
    summary character varying(500),
    steps json NOT NULL,
    warning_signs json,
    do_not json,
    sort_order smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.emergency_protocols_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.emergency_protocols_id_seq OWNED BY public.emergency_protocols.id;


CREATE TABLE public.excuse_slips (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    slip_no character varying(30) NOT NULL,
    visit_id bigint,
    patient_id bigint NOT NULL,
    type character varying(20) DEFAULT 'class'::character varying NOT NULL,
    from_date date NOT NULL,
    to_date date NOT NULL,
    reason character varying(255),
    issued_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.excuse_slips_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.excuse_slips_id_seq OWNED BY public.excuse_slips.id;


CREATE TABLE public.first_aid_kit_items (
    id bigint NOT NULL,
    first_aid_kit_id bigint NOT NULL,
    item_id bigint,
    name character varying(255) NOT NULL,
    expected_qty smallint DEFAULT '1'::smallint NOT NULL,
    current_qty smallint DEFAULT '0'::smallint NOT NULL,
    expires_on date
);


CREATE SEQUENCE public.first_aid_kit_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.first_aid_kit_items_id_seq OWNED BY public.first_aid_kit_items.id;


CREATE TABLE public.first_aid_kits (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    location character varying(255) NOT NULL,
    custodian character varying(255),
    last_checked_on date,
    status character varying(16) DEFAULT 'ok'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.first_aid_kits_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.first_aid_kits_id_seq OWNED BY public.first_aid_kits.id;


CREATE TABLE public.first_aid_restocks (
    id bigint NOT NULL,
    first_aid_kit_id bigint NOT NULL,
    restocked_on date NOT NULL,
    notes text,
    restocked_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.first_aid_restocks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.first_aid_restocks_id_seq OWNED BY public.first_aid_restocks.id;


CREATE TABLE public.guardians (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    relationship character varying(40),
    phone character varying(255),
    alt_phone character varying(255),
    email character varying(255),
    address text,
    is_preferred boolean DEFAULT false NOT NULL,
    is_emergency_contact boolean DEFAULT true NOT NULL,
    family_doctor character varying(255),
    family_hospital character varying(255),
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.guardians_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.guardians_id_seq OWNED BY public.guardians.id;


CREATE TABLE public.home_medicines (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    strength character varying(255),
    unit character varying(20) DEFAULT 'tablet'::character varying NOT NULL,
    quantity_received numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    quantity_remaining numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    parent_instructions text,
    received_on date NOT NULL,
    received_from character varying(255),
    expires_on date,
    storage_location character varying(255),
    status character varying(12) DEFAULT 'stored'::character varying NOT NULL,
    received_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.home_medicines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.home_medicines_id_seq OWNED BY public.home_medicines.id;


CREATE TABLE public.hospitals (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    type character varying(16) DEFAULT 'hospital'::character varying NOT NULL,
    specialties character varying(255),
    address text,
    phone character varying(255),
    alt_phone character varying(255),
    email character varying(255),
    contact_person character varying(255),
    distance_km numeric(6,1),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.hospitals_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hospitals_id_seq OWNED BY public.hospitals.id;


CREATE TABLE public.hostels (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    gender character varying(255) DEFAULT 'mixed'::character varying NOT NULL,
    capacity smallint,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.hostels_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.hostels_id_seq OWNED BY public.hostels.id;


CREATE TABLE public.houses (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    colour character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.houses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.houses_id_seq OWNED BY public.houses.id;


CREATE TABLE public.immunisations (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    vaccine_id bigint NOT NULL,
    campaign_id bigint,
    dose_number smallint DEFAULT '1'::smallint NOT NULL,
    given_on date NOT NULL,
    batch_no character varying(60),
    site character varying(30),
    given_by bigint,
    given_by_name character varying(255),
    source character varying(12) DEFAULT 'clinic'::character varying NOT NULL,
    next_due_on date,
    notes text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.immunisations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.immunisations_id_seq OWNED BY public.immunisations.id;


CREATE TABLE public.incidents (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    incident_no character varying(30) NOT NULL,
    patient_id bigint,
    visit_id bigint,
    occurred_at timestamp with time zone NOT NULL,
    type character varying(20) DEFAULT 'other'::character varying NOT NULL,
    location character varying(255) NOT NULL,
    activity character varying(255),
    severity character varying(12) DEFAULT 'minor'::character varying NOT NULL,
    description text NOT NULL,
    witnesses text,
    action_taken text,
    reported_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.incidents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.incidents_id_seq OWNED BY public.incidents.id;


CREATE TABLE public.items (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    type character varying(12) DEFAULT 'drug'::character varying NOT NULL,
    generic_name character varying(255) NOT NULL,
    brand_name character varying(255),
    form character varying(20),
    strength character varying(60),
    unit character varying(20) DEFAULT 'piece'::character varying NOT NULL,
    category character varying(60),
    drug_class character varying(60),
    strength_mg numeric(10,3),
    max_single_mg_per_kg numeric(8,2),
    max_daily_mg_per_kg numeric(8,2),
    reorder_level numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    track_expiry boolean DEFAULT true NOT NULL,
    unit_cost numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    shelf_location character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.items_id_seq OWNED BY public.items.id;


CREATE TABLE public.lab_request_items (
    id bigint NOT NULL,
    lab_request_id bigint NOT NULL,
    lab_test_id bigint NOT NULL,
    result_value character varying(500),
    result_numeric numeric(12,3),
    flag character varying(10),
    comment character varying(500),
    resulted_by bigint,
    resulted_at timestamp with time zone,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.lab_request_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.lab_request_items_id_seq OWNED BY public.lab_request_items.id;


CREATE TABLE public.lab_requests (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    request_no character varying(30) NOT NULL,
    patient_id bigint NOT NULL,
    visit_id bigint,
    requested_by bigint NOT NULL,
    priority character varying(10) DEFAULT 'routine'::character varying NOT NULL,
    clinical_notes text,
    status character varying(12) DEFAULT 'requested'::character varying NOT NULL,
    requested_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    collected_at timestamp with time zone,
    collected_by bigint,
    completed_at timestamp with time zone,
    cancelled_reason character varying(255),
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.lab_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.lab_requests_id_seq OWNED BY public.lab_requests.id;


CREATE TABLE public.lab_tests (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(150) NOT NULL,
    category character varying(60) DEFAULT 'Other'::character varying NOT NULL,
    specimen character varying(60),
    result_type character varying(12) DEFAULT 'text'::character varying NOT NULL,
    unit character varying(30),
    options character varying(300),
    ref_low numeric(10,2),
    ref_high numeric(10,2),
    ref_text character varying(100),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.lab_tests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.lab_tests_id_seq OWNED BY public.lab_tests.id;


CREATE TABLE public.medication_administrations (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    medication_schedule_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    scheduled_at timestamp with time zone NOT NULL,
    status character varying(10) DEFAULT 'pending'::character varying NOT NULL,
    administered_at timestamp with time zone,
    administered_by bigint,
    note character varying(255),
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.medication_administrations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.medication_administrations_id_seq OWNED BY public.medication_administrations.id;


CREATE TABLE public.medication_schedules (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    visit_id bigint,
    sickbay_admission_id bigint,
    prescription_item_id bigint,
    item_id bigint,
    drug_name character varying(255) NOT NULL,
    dose character varying(255) NOT NULL,
    route character varying(20) DEFAULT 'oral'::character varying NOT NULL,
    times json NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    source character varying(12) DEFAULT 'clinic'::character varying NOT NULL,
    instructions character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.medication_schedules_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.medication_schedules_id_seq OWNED BY public.medication_schedules.id;


CREATE TABLE public.normal_ranges (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    parameter character varying(255) NOT NULL,
    age_min numeric(5,1) DEFAULT '0'::numeric NOT NULL,
    age_max numeric(5,1) DEFAULT '120'::numeric NOT NULL,
    min_value numeric(7,1),
    max_value numeric(7,1),
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.normal_ranges_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.normal_ranges_id_seq OWNED BY public.normal_ranges.id;


CREATE TABLE public.parent_contacts (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    visit_id bigint,
    guardian_id bigint,
    method character varying(20) DEFAULT 'phone_call'::character varying NOT NULL,
    purpose character varying(255),
    message text,
    outcome character varying(255),
    contacted_by bigint,
    contacted_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.parent_contacts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.parent_contacts_id_seq OWNED BY public.parent_contacts.id;


CREATE TABLE public.patient_allergies (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    type character varying(12) DEFAULT 'drug'::character varying NOT NULL,
    allergen character varying(255) NOT NULL,
    severity character varying(12) DEFAULT 'mild'::character varying NOT NULL,
    reaction character varying(255),
    notes text,
    recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.patient_allergies_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.patient_allergies_id_seq OWNED BY public.patient_allergies.id;


CREATE TABLE public.patient_conditions (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    category character varying(20) DEFAULT 'other'::character varying NOT NULL,
    name character varying(255) NOT NULL,
    is_serious boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    since_year smallint,
    notes text,
    recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.patient_conditions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.patient_conditions_id_seq OWNED BY public.patient_conditions.id;


CREATE TABLE public.patient_medications (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    drug_name character varying(255) NOT NULL,
    dose character varying(255),
    frequency character varying(255),
    indication character varying(255),
    started_on date,
    is_active boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.patient_medications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.patient_medications_id_seq OWNED BY public.patient_medications.id;


CREATE TABLE public.patients (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    clinic_no character varying(30) NOT NULL,
    type character varying(20) DEFAULT 'student'::character varying NOT NULL,
    admission_no character varying(40),
    staff_no character varying(40),
    first_name character varying(255) NOT NULL,
    last_name character varying(255) NOT NULL,
    other_names character varying(255),
    photo_path character varying(255),
    date_of_birth date,
    gender character varying(10),
    school_class_id bigint,
    arm_id bigint,
    house_id bigint,
    hostel_id bigint,
    residence character varying(12) DEFAULT 'day'::character varying NOT NULL,
    admission_session_id bigint,
    phone character varying(255),
    address text,
    blood_group character varying(5),
    genotype character varying(5),
    height_cm numeric(5,1),
    weight_kg numeric(5,1),
    disabilities text,
    special_needs text,
    has_alert boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    archived_at timestamp with time zone,
    archive_reason character varying(255),
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.patients_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.patients_id_seq OWNED BY public.patients.id;


CREATE TABLE public.permission_role (
    role_id bigint NOT NULL,
    permission_id bigint NOT NULL
);


CREATE TABLE public.permissions (
    id bigint NOT NULL,
    key character varying(255) NOT NULL,
    "group" character varying(255) NOT NULL,
    label character varying(255) NOT NULL,
    description character varying(255)
);


CREATE SEQUENCE public.permissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permissions_id_seq OWNED BY public.permissions.id;


CREATE TABLE public.prescription_items (
    id bigint NOT NULL,
    prescription_id bigint NOT NULL,
    item_id bigint NOT NULL,
    dose_qty numeric(8,2) NOT NULL,
    frequency character varying(12) DEFAULT 'BD'::character varying NOT NULL,
    doses_per_day smallint DEFAULT '2'::smallint NOT NULL,
    route character varying(20) DEFAULT 'oral'::character varying NOT NULL,
    duration_days smallint DEFAULT '3'::smallint NOT NULL,
    quantity numeric(12,2) NOT NULL,
    quantity_dispensed numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    instructions character varying(255),
    warnings json,
    status character varying(12) DEFAULT 'pending'::character varying NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.prescription_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.prescription_items_id_seq OWNED BY public.prescription_items.id;


CREATE TABLE public.prescriptions (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    rx_no character varying(30) NOT NULL,
    visit_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    prescribed_by bigint NOT NULL,
    status character varying(12) DEFAULT 'pending'::character varying NOT NULL,
    notes text,
    weight_kg numeric(5,1),
    allergy_override_reason text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.prescriptions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.prescriptions_id_seq OWNED BY public.prescriptions.id;


CREATE TABLE public.rapid_tests (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    visit_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    test character varying(30) NOT NULL,
    result character varying(20),
    result_value character varying(255),
    notes character varying(255),
    performed_by bigint,
    performed_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.rapid_tests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.rapid_tests_id_seq OWNED BY public.rapid_tests.id;


CREATE TABLE public.referrals (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    referral_no character varying(30) NOT NULL,
    visit_id bigint,
    patient_id bigint NOT NULL,
    hospital_id bigint NOT NULL,
    urgency character varying(12) DEFAULT 'urgent'::character varying NOT NULL,
    reason text NOT NULL,
    findings text,
    treatment_given text,
    referred_by bigint,
    referred_at timestamp with time zone NOT NULL,
    transport character varying(20),
    escort_user_id bigint,
    escort_name character varying(255),
    departed_at timestamp with time zone,
    parent_notified boolean DEFAULT false NOT NULL,
    parent_notified_at timestamp with time zone,
    parent_notified_how character varying(255),
    parent_notified_by bigint,
    status character varying(12) DEFAULT 'pending'::character varying NOT NULL,
    hospital_diagnosis text,
    hospital_treatment text,
    admitted_on date,
    discharged_on date,
    returned_on date,
    follow_up_instructions text,
    result_recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.referrals_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.referrals_id_seq OWNED BY public.referrals.id;


CREATE TABLE public.requisition_lines (
    id bigint NOT NULL,
    requisition_id bigint NOT NULL,
    item_id bigint,
    description character varying(255) NOT NULL,
    quantity numeric(12,2) NOT NULL,
    unit_cost numeric(12,2) DEFAULT '0'::numeric NOT NULL
);


CREATE SEQUENCE public.requisition_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.requisition_lines_id_seq OWNED BY public.requisition_lines.id;


CREATE TABLE public.requisitions (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    requisition_no character varying(30) NOT NULL,
    status character varying(12) DEFAULT 'draft'::character varying NOT NULL,
    requested_by bigint,
    requested_on date NOT NULL,
    needed_by date,
    justification text,
    decided_by bigint,
    decided_at timestamp with time zone,
    decision_note text,
    estimated_total numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.requisitions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.requisitions_id_seq OWNED BY public.requisitions.id;


CREATE TABLE public.roles (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    slug character varying(255) NOT NULL,
    description character varying(255),
    is_system boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


CREATE TABLE public.school_classes (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    level smallint DEFAULT '1'::smallint NOT NULL,
    next_class_id bigint,
    is_final boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.school_classes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.school_classes_id_seq OWNED BY public.school_classes.id;


CREATE TABLE public.schools (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    short_name character varying(255),
    motto character varying(255),
    address text,
    phone character varying(255),
    email character varying(255),
    website character varying(255),
    logo_path character varying(255),
    principal_name character varying(255),
    letterhead_note text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.schools_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.schools_id_seq OWNED BY public.schools.id;


CREATE TABLE public.sequences (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    value bigint DEFAULT '0'::bigint NOT NULL
);


CREATE SEQUENCE public.sequences_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sequences_id_seq OWNED BY public.sequences.id;


CREATE TABLE public.settings (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    key character varying(255) NOT NULL,
    value text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.settings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.settings_id_seq OWNED BY public.settings.id;


CREATE TABLE public.shift_handovers (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    shift character varying(10) DEFAULT 'day'::character varying NOT NULL,
    handover_at timestamp with time zone NOT NULL,
    notes text NOT NULL,
    pending_tasks text,
    from_user_id bigint NOT NULL,
    acknowledged_by bigint,
    acknowledged_at timestamp with time zone,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.shift_handovers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.shift_handovers_id_seq OWNED BY public.shift_handovers.id;


CREATE TABLE public.sickbay_admissions (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    admission_no character varying(30) NOT NULL,
    patient_id bigint NOT NULL,
    visit_id bigint,
    bed_id bigint,
    admitted_at timestamp with time zone NOT NULL,
    reason text NOT NULL,
    admitted_by bigint,
    status character varying(12) DEFAULT 'admitted'::character varying NOT NULL,
    obs_interval_minutes smallint DEFAULT '240'::smallint NOT NULL,
    discharged_at timestamp with time zone,
    discharge_summary text,
    discharge_outcome character varying(24),
    discharged_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.sickbay_admissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sickbay_admissions_id_seq OWNED BY public.sickbay_admissions.id;


CREATE TABLE public.sickbay_observations (
    id bigint NOT NULL,
    sickbay_admission_id bigint NOT NULL,
    vital_id bigint,
    observed_at timestamp with time zone NOT NULL,
    meal character varying(12),
    fluid_intake_ml smallint,
    urine_output_ml smallint,
    notes text,
    recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.sickbay_observations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sickbay_observations_id_seq OWNED BY public.sickbay_observations.id;


CREATE TABLE public.stock_batches (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    item_id bigint NOT NULL,
    stock_receipt_id bigint,
    supplier_id bigint,
    batch_no character varying(60) NOT NULL,
    manufactured_on date,
    expires_on date,
    quantity_received numeric(12,2) NOT NULL,
    quantity_remaining numeric(12,2) NOT NULL,
    unit_cost numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    is_quarantined boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.stock_batches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.stock_batches_id_seq OWNED BY public.stock_batches.id;


CREATE TABLE public.stock_movements (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    item_id bigint NOT NULL,
    batch_id bigint,
    type character varying(16) NOT NULL,
    quantity numeric(12,2) NOT NULL,
    balance_after numeric(12,2),
    reason character varying(255),
    reference_type character varying(255),
    reference_id bigint,
    user_id bigint,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


CREATE SEQUENCE public.stock_movements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.stock_movements_id_seq OWNED BY public.stock_movements.id;


CREATE TABLE public.stock_receipts (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    receipt_no character varying(30) NOT NULL,
    supplier_id bigint,
    invoice_no character varying(255),
    received_on date NOT NULL,
    total_cost numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    notes text,
    received_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.stock_receipts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.stock_receipts_id_seq OWNED BY public.stock_receipts.id;


CREATE TABLE public.stocktake_lines (
    id bigint NOT NULL,
    stocktake_id bigint NOT NULL,
    item_id bigint NOT NULL,
    batch_id bigint,
    system_qty numeric(12,2) NOT NULL,
    counted_qty numeric(12,2),
    variance numeric(12,2),
    unit_cost numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    note character varying(255)
);


CREATE SEQUENCE public.stocktake_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.stocktake_lines_id_seq OWNED BY public.stocktake_lines.id;


CREATE TABLE public.stocktakes (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    reference character varying(30) NOT NULL,
    title character varying(255) NOT NULL,
    counted_on date NOT NULL,
    status character varying(12) DEFAULT 'draft'::character varying NOT NULL,
    notes text,
    created_by bigint,
    finalised_by bigint,
    finalised_at timestamp with time zone,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.stocktakes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.stocktakes_id_seq OWNED BY public.stocktakes.id;


CREATE TABLE public.suppliers (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    contact_person character varying(255),
    phone character varying(255),
    email character varying(255),
    address text,
    notes text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.suppliers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.suppliers_id_seq OWNED BY public.suppliers.id;


CREATE TABLE public.terms (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    academic_session_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    is_current boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.terms_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.terms_id_seq OWNED BY public.terms.id;


CREATE TABLE public.treatments (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    visit_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    type character varying(24) DEFAULT 'other'::character varying NOT NULL,
    description character varying(255) NOT NULL,
    given_by bigint,
    given_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.treatments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.treatments_id_seq OWNED BY public.treatments.id;


CREATE TABLE public.user_restricted_access (
    user_id bigint NOT NULL,
    category character varying(255) NOT NULL
);


CREATE TABLE public.users (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    role_id bigint,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    phone character varying(255),
    job_title character varying(255),
    status character varying(255) DEFAULT 'active'::character varying NOT NULL,
    must_change_password boolean DEFAULT false NOT NULL,
    password_changed_at timestamp with time zone,
    last_login_at timestamp with time zone,
    last_login_ip character varying(45),
    failed_login_attempts smallint DEFAULT '0'::smallint NOT NULL,
    locked_until timestamp with time zone,
    assigned_class_id bigint,
    assigned_house_id bigint,
    auth_user_id uuid,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


CREATE TABLE public.vaccination_campaigns (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    vaccine_id bigint NOT NULL,
    campaign_date date NOT NULL,
    target_group character varying(255),
    status character varying(12) DEFAULT 'planned'::character varying NOT NULL,
    notes text,
    created_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.vaccination_campaigns_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vaccination_campaigns_id_seq OWNED BY public.vaccination_campaigns.id;


CREATE TABLE public.vaccines (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    disease character varying(255),
    doses_required smallint DEFAULT '1'::smallint NOT NULL,
    interval_days smallint,
    is_routine boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.vaccines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vaccines_id_seq OWNED BY public.vaccines.id;


CREATE TABLE public.visit_diagnoses (
    id bigint NOT NULL,
    visit_id bigint NOT NULL,
    diagnosis_id bigint NOT NULL,
    type character varying(12) DEFAULT 'primary'::character varying NOT NULL,
    notes character varying(255),
    created_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.visit_diagnoses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.visit_diagnoses_id_seq OWNED BY public.visit_diagnoses.id;


CREATE TABLE public.visits (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    visit_no character varying(30) NOT NULL,
    patient_id bigint NOT NULL,
    academic_session_id bigint,
    term_id bigint,
    arrived_at timestamp with time zone NOT NULL,
    sent_by character varying(20) DEFAULT 'self'::character varying NOT NULL,
    sent_by_name character varying(255),
    priority character varying(12) DEFAULT 'routine'::character varying NOT NULL,
    status character varying(20) DEFAULT 'waiting'::character varying NOT NULL,
    complaint character varying(255) NOT NULL,
    complaint_details text,
    restricted_category character varying(40),
    called_at timestamp with time zone,
    completed_at timestamp with time zone,
    attended_by bigint,
    outcome character varying(24),
    outcome_notes text,
    follow_up_date date,
    follow_up_notes character varying(255),
    follow_up_done_at timestamp with time zone,
    created_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone
);


CREATE SEQUENCE public.visits_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.visits_id_seq OWNED BY public.visits.id;


CREATE TABLE public.vitals (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    visit_id bigint,
    sickbay_admission_id bigint,
    recorded_at timestamp with time zone NOT NULL,
    temperature_c numeric(4,1),
    systolic smallint,
    diastolic smallint,
    pulse smallint,
    resp_rate smallint,
    spo2 smallint,
    weight_kg numeric(5,1),
    height_cm numeric(5,1),
    glucose_mgdl numeric(5,1),
    pain_score smallint,
    flags json,
    notes character varying(255),
    recorded_by bigint,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.vitals_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vitals_id_seq OWNED BY public.vitals.id;


CREATE TABLE public.wards (
    id bigint NOT NULL,
    school_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    gender character varying(10) DEFAULT 'mixed'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


CREATE SEQUENCE public.wards_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.wards_id_seq OWNED BY public.wards.id;


ALTER TABLE ONLY public.academic_sessions ALTER COLUMN id SET DEFAULT nextval('public.academic_sessions_id_seq'::regclass);


ALTER TABLE ONLY public.arms ALTER COLUMN id SET DEFAULT nextval('public.arms_id_seq'::regclass);


ALTER TABLE ONLY public.attachments ALTER COLUMN id SET DEFAULT nextval('public.attachments_id_seq'::regclass);


ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


ALTER TABLE ONLY public.backups ALTER COLUMN id SET DEFAULT nextval('public.backups_id_seq'::regclass);


ALTER TABLE ONLY public.beds ALTER COLUMN id SET DEFAULT nextval('public.beds_id_seq'::regclass);


ALTER TABLE ONLY public.clinical_notes ALTER COLUMN id SET DEFAULT nextval('public.clinical_notes_id_seq'::regclass);


ALTER TABLE ONLY public.complaints ALTER COLUMN id SET DEFAULT nextval('public.complaints_id_seq'::regclass);


ALTER TABLE ONLY public.consents ALTER COLUMN id SET DEFAULT nextval('public.consents_id_seq'::regclass);


ALTER TABLE ONLY public.diagnoses ALTER COLUMN id SET DEFAULT nextval('public.diagnoses_id_seq'::regclass);


ALTER TABLE ONLY public.dispensings ALTER COLUMN id SET DEFAULT nextval('public.dispensings_id_seq'::regclass);


ALTER TABLE ONLY public.document_verifications ALTER COLUMN id SET DEFAULT nextval('public.document_verifications_id_seq'::regclass);


ALTER TABLE ONLY public.dosing_templates ALTER COLUMN id SET DEFAULT nextval('public.dosing_templates_id_seq'::regclass);


ALTER TABLE ONLY public.duty_rosters ALTER COLUMN id SET DEFAULT nextval('public.duty_rosters_id_seq'::regclass);


ALTER TABLE ONLY public.emergencies ALTER COLUMN id SET DEFAULT nextval('public.emergencies_id_seq'::regclass);


ALTER TABLE ONLY public.emergency_protocols ALTER COLUMN id SET DEFAULT nextval('public.emergency_protocols_id_seq'::regclass);


ALTER TABLE ONLY public.excuse_slips ALTER COLUMN id SET DEFAULT nextval('public.excuse_slips_id_seq'::regclass);


ALTER TABLE ONLY public.first_aid_kit_items ALTER COLUMN id SET DEFAULT nextval('public.first_aid_kit_items_id_seq'::regclass);


ALTER TABLE ONLY public.first_aid_kits ALTER COLUMN id SET DEFAULT nextval('public.first_aid_kits_id_seq'::regclass);


ALTER TABLE ONLY public.first_aid_restocks ALTER COLUMN id SET DEFAULT nextval('public.first_aid_restocks_id_seq'::regclass);


ALTER TABLE ONLY public.guardians ALTER COLUMN id SET DEFAULT nextval('public.guardians_id_seq'::regclass);


ALTER TABLE ONLY public.home_medicines ALTER COLUMN id SET DEFAULT nextval('public.home_medicines_id_seq'::regclass);


ALTER TABLE ONLY public.hospitals ALTER COLUMN id SET DEFAULT nextval('public.hospitals_id_seq'::regclass);


ALTER TABLE ONLY public.hostels ALTER COLUMN id SET DEFAULT nextval('public.hostels_id_seq'::regclass);


ALTER TABLE ONLY public.houses ALTER COLUMN id SET DEFAULT nextval('public.houses_id_seq'::regclass);


ALTER TABLE ONLY public.immunisations ALTER COLUMN id SET DEFAULT nextval('public.immunisations_id_seq'::regclass);


ALTER TABLE ONLY public.incidents ALTER COLUMN id SET DEFAULT nextval('public.incidents_id_seq'::regclass);


ALTER TABLE ONLY public.items ALTER COLUMN id SET DEFAULT nextval('public.items_id_seq'::regclass);


ALTER TABLE ONLY public.lab_request_items ALTER COLUMN id SET DEFAULT nextval('public.lab_request_items_id_seq'::regclass);


ALTER TABLE ONLY public.lab_requests ALTER COLUMN id SET DEFAULT nextval('public.lab_requests_id_seq'::regclass);


ALTER TABLE ONLY public.lab_tests ALTER COLUMN id SET DEFAULT nextval('public.lab_tests_id_seq'::regclass);


ALTER TABLE ONLY public.medication_administrations ALTER COLUMN id SET DEFAULT nextval('public.medication_administrations_id_seq'::regclass);


ALTER TABLE ONLY public.medication_schedules ALTER COLUMN id SET DEFAULT nextval('public.medication_schedules_id_seq'::regclass);


ALTER TABLE ONLY public.normal_ranges ALTER COLUMN id SET DEFAULT nextval('public.normal_ranges_id_seq'::regclass);


ALTER TABLE ONLY public.parent_contacts ALTER COLUMN id SET DEFAULT nextval('public.parent_contacts_id_seq'::regclass);


ALTER TABLE ONLY public.patient_allergies ALTER COLUMN id SET DEFAULT nextval('public.patient_allergies_id_seq'::regclass);


ALTER TABLE ONLY public.patient_conditions ALTER COLUMN id SET DEFAULT nextval('public.patient_conditions_id_seq'::regclass);


ALTER TABLE ONLY public.patient_medications ALTER COLUMN id SET DEFAULT nextval('public.patient_medications_id_seq'::regclass);


ALTER TABLE ONLY public.patients ALTER COLUMN id SET DEFAULT nextval('public.patients_id_seq'::regclass);


ALTER TABLE ONLY public.permissions ALTER COLUMN id SET DEFAULT nextval('public.permissions_id_seq'::regclass);


ALTER TABLE ONLY public.prescription_items ALTER COLUMN id SET DEFAULT nextval('public.prescription_items_id_seq'::regclass);


ALTER TABLE ONLY public.prescriptions ALTER COLUMN id SET DEFAULT nextval('public.prescriptions_id_seq'::regclass);


ALTER TABLE ONLY public.rapid_tests ALTER COLUMN id SET DEFAULT nextval('public.rapid_tests_id_seq'::regclass);


ALTER TABLE ONLY public.referrals ALTER COLUMN id SET DEFAULT nextval('public.referrals_id_seq'::regclass);


ALTER TABLE ONLY public.requisition_lines ALTER COLUMN id SET DEFAULT nextval('public.requisition_lines_id_seq'::regclass);


ALTER TABLE ONLY public.requisitions ALTER COLUMN id SET DEFAULT nextval('public.requisitions_id_seq'::regclass);


ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


ALTER TABLE ONLY public.school_classes ALTER COLUMN id SET DEFAULT nextval('public.school_classes_id_seq'::regclass);


ALTER TABLE ONLY public.schools ALTER COLUMN id SET DEFAULT nextval('public.schools_id_seq'::regclass);


ALTER TABLE ONLY public.sequences ALTER COLUMN id SET DEFAULT nextval('public.sequences_id_seq'::regclass);


ALTER TABLE ONLY public.settings ALTER COLUMN id SET DEFAULT nextval('public.settings_id_seq'::regclass);


ALTER TABLE ONLY public.shift_handovers ALTER COLUMN id SET DEFAULT nextval('public.shift_handovers_id_seq'::regclass);


ALTER TABLE ONLY public.sickbay_admissions ALTER COLUMN id SET DEFAULT nextval('public.sickbay_admissions_id_seq'::regclass);


ALTER TABLE ONLY public.sickbay_observations ALTER COLUMN id SET DEFAULT nextval('public.sickbay_observations_id_seq'::regclass);


ALTER TABLE ONLY public.stock_batches ALTER COLUMN id SET DEFAULT nextval('public.stock_batches_id_seq'::regclass);


ALTER TABLE ONLY public.stock_movements ALTER COLUMN id SET DEFAULT nextval('public.stock_movements_id_seq'::regclass);


ALTER TABLE ONLY public.stock_receipts ALTER COLUMN id SET DEFAULT nextval('public.stock_receipts_id_seq'::regclass);


ALTER TABLE ONLY public.stocktake_lines ALTER COLUMN id SET DEFAULT nextval('public.stocktake_lines_id_seq'::regclass);


ALTER TABLE ONLY public.stocktakes ALTER COLUMN id SET DEFAULT nextval('public.stocktakes_id_seq'::regclass);


ALTER TABLE ONLY public.suppliers ALTER COLUMN id SET DEFAULT nextval('public.suppliers_id_seq'::regclass);


ALTER TABLE ONLY public.terms ALTER COLUMN id SET DEFAULT nextval('public.terms_id_seq'::regclass);


ALTER TABLE ONLY public.treatments ALTER COLUMN id SET DEFAULT nextval('public.treatments_id_seq'::regclass);


ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


ALTER TABLE ONLY public.vaccination_campaigns ALTER COLUMN id SET DEFAULT nextval('public.vaccination_campaigns_id_seq'::regclass);


ALTER TABLE ONLY public.vaccines ALTER COLUMN id SET DEFAULT nextval('public.vaccines_id_seq'::regclass);


ALTER TABLE ONLY public.visit_diagnoses ALTER COLUMN id SET DEFAULT nextval('public.visit_diagnoses_id_seq'::regclass);


ALTER TABLE ONLY public.visits ALTER COLUMN id SET DEFAULT nextval('public.visits_id_seq'::regclass);


ALTER TABLE ONLY public.vitals ALTER COLUMN id SET DEFAULT nextval('public.vitals_id_seq'::regclass);


ALTER TABLE ONLY public.wards ALTER COLUMN id SET DEFAULT nextval('public.wards_id_seq'::regclass);


ALTER TABLE ONLY public.academic_sessions
    ADD CONSTRAINT academic_sessions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.arms
    ADD CONSTRAINT arms_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.backups
    ADD CONSTRAINT backups_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.beds
    ADD CONSTRAINT beds_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.consents
    ADD CONSTRAINT consents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.diagnoses
    ADD CONSTRAINT diagnoses_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.document_verifications
    ADD CONSTRAINT document_verifications_code_unique UNIQUE (code);


ALTER TABLE ONLY public.document_verifications
    ADD CONSTRAINT document_verifications_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.dosing_templates
    ADD CONSTRAINT dosing_templates_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.duty_rosters
    ADD CONSTRAINT duty_rosters_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.emergencies
    ADD CONSTRAINT emergencies_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.emergency_protocols
    ADD CONSTRAINT emergency_protocols_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.excuse_slips
    ADD CONSTRAINT excuse_slips_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.first_aid_kit_items
    ADD CONSTRAINT first_aid_kit_items_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.first_aid_kits
    ADD CONSTRAINT first_aid_kits_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.first_aid_restocks
    ADD CONSTRAINT first_aid_restocks_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.guardians
    ADD CONSTRAINT guardians_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.home_medicines
    ADD CONSTRAINT home_medicines_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.hospitals
    ADD CONSTRAINT hospitals_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.hostels
    ADD CONSTRAINT hostels_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.houses
    ADD CONSTRAINT houses_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.immunisations
    ADD CONSTRAINT immunisations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.incidents
    ADD CONSTRAINT incidents_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.lab_request_items
    ADD CONSTRAINT lab_items_request_test_unique UNIQUE (lab_request_id, lab_test_id);


ALTER TABLE ONLY public.lab_request_items
    ADD CONSTRAINT lab_request_items_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_school_id_request_no_unique UNIQUE (school_id, request_no);


ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_school_id_name_unique UNIQUE (school_id, name);


ALTER TABLE ONLY public.medication_administrations
    ADD CONSTRAINT med_admin_schedule_time_unique UNIQUE (medication_schedule_id, scheduled_at);


ALTER TABLE ONLY public.medication_administrations
    ADD CONSTRAINT medication_administrations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.medication_schedules
    ADD CONSTRAINT medication_schedules_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.normal_ranges
    ADD CONSTRAINT normal_ranges_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.parent_contacts
    ADD CONSTRAINT parent_contacts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.patient_allergies
    ADD CONSTRAINT patient_allergies_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.patient_conditions
    ADD CONSTRAINT patient_conditions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.patient_medications
    ADD CONSTRAINT patient_medications_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_school_id_clinic_no_unique UNIQUE (school_id, clinic_no);


ALTER TABLE ONLY public.permission_role
    ADD CONSTRAINT permission_role_pkey PRIMARY KEY (role_id, permission_id);


ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_key_unique UNIQUE (key);


ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.rapid_tests
    ADD CONSTRAINT rapid_tests_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.requisition_lines
    ADD CONSTRAINT requisition_lines_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.requisitions
    ADD CONSTRAINT requisitions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_school_id_slug_unique UNIQUE (school_id, slug);


ALTER TABLE ONLY public.school_classes
    ADD CONSTRAINT school_classes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.schools
    ADD CONSTRAINT schools_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.sequences
    ADD CONSTRAINT sequences_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.sequences
    ADD CONSTRAINT sequences_school_id_name_unique UNIQUE (school_id, name);


ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_school_id_key_unique UNIQUE (school_id, key);


ALTER TABLE ONLY public.shift_handovers
    ADD CONSTRAINT shift_handovers_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.sickbay_observations
    ADD CONSTRAINT sickbay_observations_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.stock_batches
    ADD CONSTRAINT stock_batches_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.stock_receipts
    ADD CONSTRAINT stock_receipts_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.stocktake_lines
    ADD CONSTRAINT stocktake_lines_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.stocktakes
    ADD CONSTRAINT stocktakes_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.terms
    ADD CONSTRAINT terms_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.treatments
    ADD CONSTRAINT treatments_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.user_restricted_access
    ADD CONSTRAINT user_restricted_access_pkey PRIMARY KEY (user_id, category);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.vaccination_campaigns
    ADD CONSTRAINT vaccination_campaigns_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.vaccines
    ADD CONSTRAINT vaccines_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.visit_diagnoses
    ADD CONSTRAINT visit_diagnoses_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_school_id_visit_no_unique UNIQUE (school_id, visit_no);


ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_pkey PRIMARY KEY (id);


ALTER TABLE ONLY public.wards
    ADD CONSTRAINT wards_pkey PRIMARY KEY (id);


CREATE INDEX attachments_attachable_type_attachable_id_index ON public.attachments USING btree (attachable_type, attachable_id);


CREATE INDEX attachments_patient_id_index ON public.attachments USING btree (patient_id);


CREATE INDEX audit_logs_auditable_type_auditable_id_index ON public.audit_logs USING btree (auditable_type, auditable_id);


CREATE INDEX audit_logs_created_at_index ON public.audit_logs USING btree (created_at);


CREATE INDEX audit_logs_event_index ON public.audit_logs USING btree (event);


CREATE INDEX audit_logs_patient_id_index ON public.audit_logs USING btree (patient_id);


CREATE INDEX audit_logs_school_id_index ON public.audit_logs USING btree (school_id);


CREATE INDEX audit_logs_user_id_index ON public.audit_logs USING btree (user_id);


CREATE INDEX clinical_notes_visit_id_index ON public.clinical_notes USING btree (visit_id);


CREATE INDEX diagnoses_school_id_code_index ON public.diagnoses USING btree (school_id, code);


CREATE INDEX dispensings_item_id_dispensed_at_index ON public.dispensings USING btree (item_id, dispensed_at);


CREATE INDEX document_verifications_doc_type_doc_ref_index ON public.document_verifications USING btree (doc_type, doc_ref);


CREATE INDEX document_verifications_fingerprint_index ON public.document_verifications USING btree (fingerprint);


CREATE INDEX duty_rosters_school_id_duty_date_index ON public.duty_rosters USING btree (school_id, duty_date);


CREATE INDEX immunisations_patient_id_vaccine_id_index ON public.immunisations USING btree (patient_id, vaccine_id);


CREATE INDEX items_school_id_type_generic_name_index ON public.items USING btree (school_id, type, generic_name);


CREATE INDEX lab_requests_status_requested_at_index ON public.lab_requests USING btree (status, requested_at);


CREATE INDEX med_admin_due_index ON public.medication_administrations USING btree (school_id, scheduled_at, status);


CREATE INDEX medication_schedules_sickbay_admission_id_index ON public.medication_schedules USING btree (sickbay_admission_id);


CREATE INDEX normal_ranges_school_id_parameter_index ON public.normal_ranges USING btree (school_id, parameter);


CREATE INDEX patients_school_id_admission_no_index ON public.patients USING btree (school_id, admission_no);


CREATE INDEX patients_school_id_last_name_first_name_index ON public.patients USING btree (school_id, last_name, first_name);


CREATE INDEX patients_school_id_status_school_class_id_index ON public.patients USING btree (school_id, status, school_class_id);


CREATE INDEX prescriptions_school_id_status_index ON public.prescriptions USING btree (school_id, status);


CREATE INDEX sickbay_admissions_school_id_status_index ON public.sickbay_admissions USING btree (school_id, status);


CREATE INDEX stock_batches_item_id_expires_on_index ON public.stock_batches USING btree (item_id, expires_on);


CREATE INDEX stock_movements_item_id_created_at_index ON public.stock_movements USING btree (item_id, created_at);


CREATE INDEX stock_movements_school_id_type_created_at_index ON public.stock_movements USING btree (school_id, type, created_at);


CREATE INDEX visits_patient_id_arrived_at_index ON public.visits USING btree (patient_id, arrived_at);


CREATE INDEX visits_school_id_arrived_at_index ON public.visits USING btree (school_id, arrived_at);


CREATE INDEX visits_school_id_status_index ON public.visits USING btree (school_id, status);


CREATE INDEX vitals_patient_id_recorded_at_index ON public.vitals USING btree (patient_id, recorded_at);


CREATE INDEX vitals_sickbay_admission_id_index ON public.vitals USING btree (sickbay_admission_id);


CREATE INDEX vitals_visit_id_index ON public.vitals USING btree (visit_id);


ALTER TABLE ONLY public.academic_sessions
    ADD CONSTRAINT academic_sessions_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.arms
    ADD CONSTRAINT arms_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_uploaded_by_foreign FOREIGN KEY (uploaded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.beds
    ADD CONSTRAINT beds_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.beds
    ADD CONSTRAINT beds_ward_id_foreign FOREIGN KEY (ward_id) REFERENCES public.wards(id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_amends_note_id_foreign FOREIGN KEY (amends_note_id) REFERENCES public.clinical_notes(id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_author_id_foreign FOREIGN KEY (author_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_reviewed_by_foreign FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.consents
    ADD CONSTRAINT consents_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.consents
    ADD CONSTRAINT consents_recorded_by_foreign FOREIGN KEY (recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.diagnoses
    ADD CONSTRAINT diagnoses_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_batch_id_foreign FOREIGN KEY (batch_id) REFERENCES public.stock_batches(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_dispensed_by_foreign FOREIGN KEY (dispensed_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_prescription_item_id_foreign FOREIGN KEY (prescription_item_id) REFERENCES public.prescription_items(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.dispensings
    ADD CONSTRAINT dispensings_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.document_verifications
    ADD CONSTRAINT document_verifications_issued_by_foreign FOREIGN KEY (issued_by) REFERENCES public.users(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.document_verifications
    ADD CONSTRAINT document_verifications_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.dosing_templates
    ADD CONSTRAINT dosing_templates_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.dosing_templates
    ADD CONSTRAINT dosing_templates_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.duty_rosters
    ADD CONSTRAINT duty_rosters_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.duty_rosters
    ADD CONSTRAINT duty_rosters_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.emergencies
    ADD CONSTRAINT emergencies_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.emergencies
    ADD CONSTRAINT emergencies_recorded_by_foreign FOREIGN KEY (recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.emergencies
    ADD CONSTRAINT emergencies_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.emergencies
    ADD CONSTRAINT emergencies_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.emergency_protocols
    ADD CONSTRAINT emergency_protocols_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.excuse_slips
    ADD CONSTRAINT excuse_slips_issued_by_foreign FOREIGN KEY (issued_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.excuse_slips
    ADD CONSTRAINT excuse_slips_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.excuse_slips
    ADD CONSTRAINT excuse_slips_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.excuse_slips
    ADD CONSTRAINT excuse_slips_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.first_aid_kit_items
    ADD CONSTRAINT first_aid_kit_items_first_aid_kit_id_foreign FOREIGN KEY (first_aid_kit_id) REFERENCES public.first_aid_kits(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.first_aid_kit_items
    ADD CONSTRAINT first_aid_kit_items_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.first_aid_kits
    ADD CONSTRAINT first_aid_kits_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.first_aid_restocks
    ADD CONSTRAINT first_aid_restocks_first_aid_kit_id_foreign FOREIGN KEY (first_aid_kit_id) REFERENCES public.first_aid_kits(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.first_aid_restocks
    ADD CONSTRAINT first_aid_restocks_restocked_by_foreign FOREIGN KEY (restocked_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.guardians
    ADD CONSTRAINT guardians_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.home_medicines
    ADD CONSTRAINT home_medicines_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.home_medicines
    ADD CONSTRAINT home_medicines_received_by_foreign FOREIGN KEY (received_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.home_medicines
    ADD CONSTRAINT home_medicines_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.hospitals
    ADD CONSTRAINT hospitals_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.hostels
    ADD CONSTRAINT hostels_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.houses
    ADD CONSTRAINT houses_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.immunisations
    ADD CONSTRAINT immunisations_campaign_id_foreign FOREIGN KEY (campaign_id) REFERENCES public.vaccination_campaigns(id);


ALTER TABLE ONLY public.immunisations
    ADD CONSTRAINT immunisations_given_by_foreign FOREIGN KEY (given_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.immunisations
    ADD CONSTRAINT immunisations_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.immunisations
    ADD CONSTRAINT immunisations_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.immunisations
    ADD CONSTRAINT immunisations_vaccine_id_foreign FOREIGN KEY (vaccine_id) REFERENCES public.vaccines(id);


ALTER TABLE ONLY public.incidents
    ADD CONSTRAINT incidents_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.incidents
    ADD CONSTRAINT incidents_reported_by_foreign FOREIGN KEY (reported_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.incidents
    ADD CONSTRAINT incidents_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.incidents
    ADD CONSTRAINT incidents_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.lab_request_items
    ADD CONSTRAINT lab_request_items_lab_request_id_foreign FOREIGN KEY (lab_request_id) REFERENCES public.lab_requests(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.lab_request_items
    ADD CONSTRAINT lab_request_items_lab_test_id_foreign FOREIGN KEY (lab_test_id) REFERENCES public.lab_tests(id);


ALTER TABLE ONLY public.lab_request_items
    ADD CONSTRAINT lab_request_items_resulted_by_foreign FOREIGN KEY (resulted_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_collected_by_foreign FOREIGN KEY (collected_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.lab_requests
    ADD CONSTRAINT lab_requests_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.medication_administrations
    ADD CONSTRAINT medication_administrations_administered_by_foreign FOREIGN KEY (administered_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.medication_administrations
    ADD CONSTRAINT medication_administrations_medication_schedule_id_foreign FOREIGN KEY (medication_schedule_id) REFERENCES public.medication_schedules(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.medication_administrations
    ADD CONSTRAINT medication_administrations_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.medication_administrations
    ADD CONSTRAINT medication_administrations_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.medication_schedules
    ADD CONSTRAINT medication_schedules_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.medication_schedules
    ADD CONSTRAINT medication_schedules_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.medication_schedules
    ADD CONSTRAINT medication_schedules_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.medication_schedules
    ADD CONSTRAINT medication_schedules_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.normal_ranges
    ADD CONSTRAINT normal_ranges_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.parent_contacts
    ADD CONSTRAINT parent_contacts_contacted_by_foreign FOREIGN KEY (contacted_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.parent_contacts
    ADD CONSTRAINT parent_contacts_guardian_id_foreign FOREIGN KEY (guardian_id) REFERENCES public.guardians(id);


ALTER TABLE ONLY public.parent_contacts
    ADD CONSTRAINT parent_contacts_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.parent_contacts
    ADD CONSTRAINT parent_contacts_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.parent_contacts
    ADD CONSTRAINT parent_contacts_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.patient_allergies
    ADD CONSTRAINT patient_allergies_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.patient_allergies
    ADD CONSTRAINT patient_allergies_recorded_by_foreign FOREIGN KEY (recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.patient_conditions
    ADD CONSTRAINT patient_conditions_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.patient_conditions
    ADD CONSTRAINT patient_conditions_recorded_by_foreign FOREIGN KEY (recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.patient_medications
    ADD CONSTRAINT patient_medications_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_admission_session_id_foreign FOREIGN KEY (admission_session_id) REFERENCES public.academic_sessions(id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_arm_id_foreign FOREIGN KEY (arm_id) REFERENCES public.arms(id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_hostel_id_foreign FOREIGN KEY (hostel_id) REFERENCES public.hostels(id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_house_id_foreign FOREIGN KEY (house_id) REFERENCES public.houses(id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_school_class_id_foreign FOREIGN KEY (school_class_id) REFERENCES public.school_classes(id);


ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.permission_role
    ADD CONSTRAINT permission_role_permission_id_foreign FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.permission_role
    ADD CONSTRAINT permission_role_role_id_foreign FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_prescription_id_foreign FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_prescribed_by_foreign FOREIGN KEY (prescribed_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.rapid_tests
    ADD CONSTRAINT rapid_tests_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.rapid_tests
    ADD CONSTRAINT rapid_tests_performed_by_foreign FOREIGN KEY (performed_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.rapid_tests
    ADD CONSTRAINT rapid_tests_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.rapid_tests
    ADD CONSTRAINT rapid_tests_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_escort_user_id_foreign FOREIGN KEY (escort_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_hospital_id_foreign FOREIGN KEY (hospital_id) REFERENCES public.hospitals(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_parent_notified_by_foreign FOREIGN KEY (parent_notified_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_referred_by_foreign FOREIGN KEY (referred_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_result_recorded_by_foreign FOREIGN KEY (result_recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.referrals
    ADD CONSTRAINT referrals_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.requisition_lines
    ADD CONSTRAINT requisition_lines_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.requisition_lines
    ADD CONSTRAINT requisition_lines_requisition_id_foreign FOREIGN KEY (requisition_id) REFERENCES public.requisitions(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.requisitions
    ADD CONSTRAINT requisitions_decided_by_foreign FOREIGN KEY (decided_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.requisitions
    ADD CONSTRAINT requisitions_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.requisitions
    ADD CONSTRAINT requisitions_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.school_classes
    ADD CONSTRAINT school_classes_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.sequences
    ADD CONSTRAINT sequences_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.shift_handovers
    ADD CONSTRAINT shift_handovers_acknowledged_by_foreign FOREIGN KEY (acknowledged_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.shift_handovers
    ADD CONSTRAINT shift_handovers_from_user_id_foreign FOREIGN KEY (from_user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.shift_handovers
    ADD CONSTRAINT shift_handovers_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_admitted_by_foreign FOREIGN KEY (admitted_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_bed_id_foreign FOREIGN KEY (bed_id) REFERENCES public.beds(id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_discharged_by_foreign FOREIGN KEY (discharged_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.sickbay_admissions
    ADD CONSTRAINT sickbay_admissions_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.sickbay_observations
    ADD CONSTRAINT sickbay_observations_recorded_by_foreign FOREIGN KEY (recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.sickbay_observations
    ADD CONSTRAINT sickbay_observations_sickbay_admission_id_foreign FOREIGN KEY (sickbay_admission_id) REFERENCES public.sickbay_admissions(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.stock_batches
    ADD CONSTRAINT stock_batches_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.stock_batches
    ADD CONSTRAINT stock_batches_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.stock_batches
    ADD CONSTRAINT stock_batches_stock_receipt_id_foreign FOREIGN KEY (stock_receipt_id) REFERENCES public.stock_receipts(id);


ALTER TABLE ONLY public.stock_batches
    ADD CONSTRAINT stock_batches_supplier_id_foreign FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id);


ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_batch_id_foreign FOREIGN KEY (batch_id) REFERENCES public.stock_batches(id);


ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id);


ALTER TABLE ONLY public.stock_receipts
    ADD CONSTRAINT stock_receipts_received_by_foreign FOREIGN KEY (received_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.stock_receipts
    ADD CONSTRAINT stock_receipts_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.stock_receipts
    ADD CONSTRAINT stock_receipts_supplier_id_foreign FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id);


ALTER TABLE ONLY public.stocktake_lines
    ADD CONSTRAINT stocktake_lines_batch_id_foreign FOREIGN KEY (batch_id) REFERENCES public.stock_batches(id);


ALTER TABLE ONLY public.stocktake_lines
    ADD CONSTRAINT stocktake_lines_item_id_foreign FOREIGN KEY (item_id) REFERENCES public.items(id);


ALTER TABLE ONLY public.stocktake_lines
    ADD CONSTRAINT stocktake_lines_stocktake_id_foreign FOREIGN KEY (stocktake_id) REFERENCES public.stocktakes(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.stocktakes
    ADD CONSTRAINT stocktakes_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.stocktakes
    ADD CONSTRAINT stocktakes_finalised_by_foreign FOREIGN KEY (finalised_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.stocktakes
    ADD CONSTRAINT stocktakes_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.terms
    ADD CONSTRAINT terms_academic_session_id_foreign FOREIGN KEY (academic_session_id) REFERENCES public.academic_sessions(id);


ALTER TABLE ONLY public.terms
    ADD CONSTRAINT terms_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.treatments
    ADD CONSTRAINT treatments_given_by_foreign FOREIGN KEY (given_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.treatments
    ADD CONSTRAINT treatments_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.treatments
    ADD CONSTRAINT treatments_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.treatments
    ADD CONSTRAINT treatments_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id);


ALTER TABLE ONLY public.user_restricted_access
    ADD CONSTRAINT user_restricted_access_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_assigned_class_id_foreign FOREIGN KEY (assigned_class_id) REFERENCES public.school_classes(id);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_assigned_house_id_foreign FOREIGN KEY (assigned_house_id) REFERENCES public.houses(id);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_id_foreign FOREIGN KEY (role_id) REFERENCES public.roles(id);


ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.vaccination_campaigns
    ADD CONSTRAINT vaccination_campaigns_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.vaccination_campaigns
    ADD CONSTRAINT vaccination_campaigns_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.vaccination_campaigns
    ADD CONSTRAINT vaccination_campaigns_vaccine_id_foreign FOREIGN KEY (vaccine_id) REFERENCES public.vaccines(id);


ALTER TABLE ONLY public.vaccines
    ADD CONSTRAINT vaccines_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.visit_diagnoses
    ADD CONSTRAINT visit_diagnoses_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.visit_diagnoses
    ADD CONSTRAINT visit_diagnoses_diagnosis_id_foreign FOREIGN KEY (diagnosis_id) REFERENCES public.diagnoses(id);


ALTER TABLE ONLY public.visit_diagnoses
    ADD CONSTRAINT visit_diagnoses_visit_id_foreign FOREIGN KEY (visit_id) REFERENCES public.visits(id) ON DELETE CASCADE;


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_academic_session_id_foreign FOREIGN KEY (academic_session_id) REFERENCES public.academic_sessions(id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_attended_by_foreign FOREIGN KEY (attended_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_term_id_foreign FOREIGN KEY (term_id) REFERENCES public.terms(id);


ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_patient_id_foreign FOREIGN KEY (patient_id) REFERENCES public.patients(id);


ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_recorded_by_foreign FOREIGN KEY (recorded_by) REFERENCES public.users(id);


ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);


ALTER TABLE ONLY public.wards
    ADD CONSTRAINT wards_school_id_foreign FOREIGN KEY (school_id) REFERENCES public.schools(id);
