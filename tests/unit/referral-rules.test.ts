import { describe, expect, it } from 'vitest';
import { draftFindings, draftTreatment, hospitalInputSchema, parseHospitalFilters, parseReferralFilters, referralInputSchema, resultInputSchema, statusTone, urgencyTone } from '@/lib/domain/referrals/rules';

const good = { patientId: '4', hospitalId: '2', urgency: 'urgent', reason: ' Suspected fracture ' };

describe('referral input', () => {
  it('needs a patient, a hospital, an urgency and a reason', () => {
    expect(referralInputSchema.parse(good)).toMatchObject({ patientId: 4, hospitalId: 2, urgency: 'urgent', reason: 'Suspected fracture', visitId: null, transport: null, parentNotified: false, departedAt: '' });
    for (const bad of [{ patientId: '' }, { hospitalId: '' }, { urgency: 'whenever' }, { reason: '  ' }]) expect(referralInputSchema.safeParse({ ...good, ...bad }).success).toBe(false);
  });
  it('checks the transport and the time left, and reads the tick box', () => {
    expect(referralInputSchema.safeParse({ ...good, transport: 'helicopter' }).success).toBe(false);
    expect(referralInputSchema.parse({ ...good, transport: 'ambulance' }).transport).toBe('ambulance');
    expect(referralInputSchema.safeParse({ ...good, departedAt: 'soon' }).success).toBe(false);
    expect(referralInputSchema.parse({ ...good, departedAt: '2026-12-01T09:30', parentNotified: 'on', parentNotifiedHow: 'Phone call' })).toMatchObject({ departedAt: '2026-12-01T09:30', parentNotified: true, parentNotifiedHow: 'Phone call' });
  });
});

describe('hospital result', () => {
  it('accepts a status with optional details and dates', () => {
    expect(resultInputSchema.parse({ status: 'admitted', admittedOn: '2026-12-02', hospitalDiagnosis: 'Malaria' })).toMatchObject({ status: 'admitted', admittedOn: '2026-12-02', hospitalDiagnosis: 'Malaria', dischargedOn: null });
    expect(resultInputSchema.safeParse({ status: 'gone' }).success).toBe(false);
    expect(resultInputSchema.safeParse({ status: 'attended', returnedOn: '02/12/2026' }).success).toBe(false);
  });
  it('does not allow a discharge before the admission', () => {
    const r = resultInputSchema.safeParse({ status: 'discharged', admittedOn: '2026-12-05', dischargedOn: '2026-12-02' });
    expect(r.success).toBe(false);
    expect(resultInputSchema.safeParse({ status: 'discharged', admittedOn: '2026-12-02', dischargedOn: '2026-12-02' }).success).toBe(true);
  });
});

describe('hospital directory entry', () => {
  it('needs a name and a known type, and keeps the distance in range', () => {
    expect(hospitalInputSchema.parse({ name: ' City Hospital ', type: 'hospital', distanceKm: '3.5' })).toMatchObject({ name: 'City Hospital', distanceKm: 3.5, isActive: true, email: null });
    expect(hospitalInputSchema.parse({ name: 'x', type: 'clinic' }).distanceKm).toBeUndefined();
    expect(hospitalInputSchema.safeParse({ name: '', type: 'hospital' }).success).toBe(false);
    expect(hospitalInputSchema.safeParse({ name: 'x', type: 'spa' }).success).toBe(false);
    expect(hospitalInputSchema.safeParse({ name: 'x', type: 'clinic', distanceKm: '10000' }).success).toBe(false);
    expect(hospitalInputSchema.safeParse({ name: 'x', type: 'clinic', email: 'nope' }).success).toBe(false);
  });
  it('reads the "offer this hospital" switch', () => {
    expect(hospitalInputSchema.parse({ name: 'x', type: 'clinic', isActive: 'off' }).isActive).toBe(false);
    expect(hospitalInputSchema.parse({ name: 'x', type: 'clinic', isActive: 'on' }).isActive).toBe(true);
  });
});

describe('filters and tones', () => {
  it('ignores values that are not on the lists', () => {
    expect(parseReferralFilters({ status: 'pending', urgency: 'x', hospital: '3', q: ' ada ', page: '2' })).toEqual({ status: 'pending', urgency: '', hospital: 3, q: 'ada', page: 2 });
    expect(parseReferralFilters({ hospital: 'abc', page: '0' })).toMatchObject({ hospital: null, page: 1 });
    expect(parseHospitalFilters({ type: 'spa', q: 'x' })).toEqual({ q: 'x', type: '' });
  });
  it('colours status and urgency', () => {
    expect([statusTone('closed'), statusTone('returned'), statusTone('admitted'), statusTone('pending')]).toEqual(['success', 'success', 'info', 'warning']);
    expect([urgencyTone('emergency'), urgencyTone('urgent'), urgencyTone('routine')]).toEqual(['danger', 'warning', 'muted']);
  });
});

describe('letter drafts', () => {
  it('starts the findings with the last vitals, then the examination and assessment', () => {
    const text = draftFindings({ temperatureC: '38.9', systolic: 110, diastolic: 70, pulse: 96, spo2: null }, { examination: 'Swollen ankle', assessment: 'Possible fracture' });
    expect(text).toBe('Vitals: temp 38.9 °C, BP 110/70, pulse 96, SpO₂ –%.\nSwollen ankle\nPossible fracture');
    expect(draftFindings(null, null)).toBe('');
  });
  it('lists the treatment given and each drug once', () => {
    expect(draftTreatment(['Splinted', 'Ice'], ['Paracetamol 500 mg', 'Paracetamol 500 mg', 'Ibuprofen'])).toBe('Splinted; Ice\nDrugs given: Paracetamol 500 mg, Ibuprofen');
    expect(draftTreatment([], [])).toBe('');
  });
});
