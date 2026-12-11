import type { ReactNode } from 'react';
import type { DowntimeFormKey } from '@/lib/domain/forms/catalogue';

const Line = ({ w = 'min-w-[8rem] flex-1' }: { w?: string }) => <span className={`inline-block h-5 border-b border-black align-bottom ${w}`} />;
const Box = () => <span className="inline-block h-4 w-4 border border-black align-middle" />;
const Row = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`flex items-end gap-2 ${className}`}>{children}</div>;
const Label = ({ children }: { children: ReactNode }) => <p className="text-[10px] font-bold uppercase tracking-wider">{children}</p>;
const Ruled = ({ label, tall = 'h-12' }: { label: string; tall?: string }) => (
  <div>
    <Label>{label}</Label>
    <div className={`${tall} border-b border-black`} />
    <div className="h-6 border-b border-black" />
  </div>
);
const Signatures = ({ left, right }: { left: string; right: string }) => (
  <div className="mt-6 flex gap-8 text-[11px]">
    <div className="flex-1 border-t border-black pt-1">{left}</div>
    <div className="flex-1 border-t border-black pt-1">{right}</div>
  </div>
);
const Grid = ({ heads, rows, rowClass = 'h-8', numbered = false, caption }: { heads: string[]; rows: number; rowClass?: string; numbered?: boolean; caption: string }) => (
  <table className="w-full border border-black text-center text-[11px]">
    <caption className="sr-only">{caption}</caption>
    <thead><tr className="bg-gray-100 text-[10px] uppercase">{heads.map((h) => <th key={h} scope="col" className="border border-black py-1 font-semibold">{h}</th>)}</tr></thead>
    <tbody>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} className={rowClass}>
          {heads.map((h, c) => <td key={h} className="border border-black text-gray-500">{numbered && c === 0 ? r + 1 : ''}</td>)}
        </tr>
      ))}
    </tbody>
  </table>
);

/** The blank sheets. `person` is the place's word for the people looked after ("Student", "Patient"). */
export function Sheet({ form, person }: { form: DowntimeFormKey; person: string }) {
  switch (form) {
    case 'visit-sheet':
      return (
        <div className="space-y-3 text-[12px]">
          <Row><span>{person} name</span><Line /><span className="ml-2">Group</span><Line w="w-40" /></Row>
          <Row><span>Clinic / ID no.</span><Line /><span className="ml-2">Arrived (date and time)</span><Line /></Row>
          <Row><span>Sent by</span><Box /> self <Box /> teacher <Box /> house master <Box /> parent<span className="ml-4">Priority</span><Box /> emergency <Box /> urgent <Box /> routine</Row>
          <Row><span>Complaint</span><Line /></Row>
          <Label>Vital signs</Label>
          <Grid caption="Vital signs" heads={['Time', 'Temp °C', 'BP', 'Pulse', 'Resp', 'SpO₂ %', 'Glucose', 'Pain /10', 'Weight kg']} rows={3} rowClass="h-7" />
          <Ruled label="History of presenting complaint" />
          <Ruled label="Examination findings" />
          <Ruled label="Assessment / diagnosis (ICD-10 if known)" />
          <Ruled label="Tests done (malaria RDT, urinalysis, glucose, pregnancy where policy allows)" />
          <Ruled label="Treatment given and drugs prescribed (name, dose, frequency, days, quantity)" />
          <p className="text-[11px]">Allergy check done <Box /> &nbsp; Outcome: <Box /> back to class <Box /> rest in hostel <Box /> sick bay <Box /> sent home <Box /> referred</p>
          <Row><span>Follow-up date</span><Line /><span className="ml-2">Guardian informed (how / who)</span><Line /></Row>
          <Signatures left="Nurse / doctor: name and signature" right="Time seen" />
        </div>
      );
    case 'queue-log':
      return (
        <>
          <Grid caption="Waiting-room log" heads={['#', 'Time in', `${person} name`, 'Group', 'Complaint', 'Sent by', 'E / U / R', 'Seen']} rows={24} numbered />
          <p className="mt-2 text-[10px]">E = emergency (seen first), U = urgent, R = routine. Date: ____________________</p>
        </>
      );
    case 'medication-chart':
      return (
        <>
          <Row className="mb-3 text-[12px]"><span>{person}</span><Line /><span className="ml-2">Group</span><Line w="w-40" /><span className="ml-2">Allergies</span><Line w="w-48" /></Row>
          <Grid caption="Medication chart" heads={['Medicine and strength', 'Dose / route', 'Times', 'Day 1 date ___', 'Day 2 date ___', 'Day 3 date ___', 'Day 4 date ___', 'Day 5 date ___']} rows={8} rowClass="h-10" />
          <p className="mt-2 text-[10px]">Write G (given), M (missed) or R (refused) with your initials. Give the reason for M or R on the back.</p>
        </>
      );
    case 'observation-chart':
      return (
        <>
          <Row className="mb-3 text-[12px]"><span>{person}</span><Line /><span className="ml-2">Bed</span><Line w="w-32" /><span className="ml-2">Admitted</span><Line w="w-44" /></Row>
          <Grid caption="Observation chart" heads={['Date / time', 'Temp', 'BP', 'Pulse', 'Resp', 'SpO₂', 'Pain', 'Meal', 'Fluids mL', 'Nurse note and initials']} rows={14} />
          <div className="mt-3 grid grid-cols-2 gap-4 text-[11px]">
            <div><Label>Shift handover notes</Label><div className="h-16 border border-black" /></div>
            <div><Label>Discharge summary and outcome</Label><div className="h-16 border border-black" /></div>
          </div>
        </>
      );
    case 'excuse-slip':
      return (
        <>
          {[1, 2].map((copy) => (
            <div key={copy} className="mb-8 break-inside-avoid rounded-lg border border-dashed border-black p-5 text-[13px]">
              <p className="mb-3 text-center text-sm font-extrabold uppercase tracking-widest">Excuse slip</p>
              <p className="mb-2">To: the class teacher / house master / games master</p>
              <Row className="mb-2"><span>Please excuse</span><Line /><span>of</span><Line /></Row>
              <p className="mb-2">from <Box /> class <Box /> sports <Box /> prep <Box /> all activities, from ______ / ______ / ______ to ______ / ______ / ______. They were seen at the clinic.</p>
              <Signatures left="Nurse / doctor: name, signature, date" right="Received by (teacher)" />
            </div>
          ))}
        </>
      );
    case 'referral-letter':
      return (
        <div className="space-y-3 text-[12px]">
          <Row><span>To (hospital / doctor)</span><Line /><span className="ml-2">Date</span><Line w="w-44" /></Row>
          <Row><span>Re: {person.toLowerCase()}</span><Line /><span className="ml-2">Age</span><Line w="w-24" /><span className="ml-2">Group</span><Line w="w-32" /></Row>
          <Row><span>Blood group / genotype</span><Line /><span className="ml-2">Weight</span><Line /><span className="ml-2 font-semibold">Allergies</span><Line /></Row>
          <p>Urgency: <Box /> routine &nbsp; <Box /> urgent &nbsp; <Box /> emergency</p>
          <Ruled label="Reason for referral" tall="h-14" />
          <Ruled label="Clinical findings and vital signs" tall="h-14" />
          <Ruled label="Treatment already given (drugs, doses, times)" tall="h-14" />
          <Row><span>Escort</span><Line /><span className="ml-2">Transport</span><Line /></Row>
          <Row><span>Guardian informed (name, phone, time)</span><Line /></Row>
          <p className="mt-4">Please send back your diagnosis, treatment and follow-up. Thank you.</p>
          <Signatures left="Referring nurse / doctor: name, signature, stamp" right="Receiving doctor: name, signature, date" />
        </div>
      );
    case 'incident-report':
      return (
        <div className="space-y-3 text-[12px]">
          <Row><span>{person}</span><Line /><span className="ml-2">Group</span><Line w="w-32" /></Row>
          <Row><span>Date and time</span><Line /><span className="ml-2">Location</span><Line /><span className="ml-2">Activity</span><Line /></Row>
          <p>Type: <Box /> sports injury &nbsp; <Box /> fight &nbsp; <Box /> fall &nbsp; <Box /> burn &nbsp; <Box /> other &nbsp;&nbsp;&nbsp; Severity: <Box /> mild &nbsp; <Box /> moderate &nbsp; <Box /> severe</p>
          <Ruled label="What happened" tall="h-14" />
          <Ruled label="Witnesses (names)" tall="h-14" />
          <Ruled label="Action taken and first aid given" tall="h-14" />
          <Signatures left="Reported by: name and signature" right="Head of the place" />
        </div>
      );
  }
}
