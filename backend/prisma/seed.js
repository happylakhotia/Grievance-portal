import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';

export async function seedDatabase() {
  const passwordHash = await bcrypt.hash('password123', 10);

  const usersData = [
    {
      id: 'usr-contractor-apco',
      email: 'rajesh.sharma@apcoinfra.in',
      passwordHash,
      name: 'Rajesh Sharma',
      initials: 'RS',
      role: 'CONTRACTOR',
      level: null,
      companyName: 'APCO Infratech Pvt. Ltd.',
      designation: 'Project Coordinator',
      packages: ['PKG-01', 'PKG-02', 'PKG-03'],
    },
    {
      id: 'usr-contractor-dbl',
      email: 'karan.malhotra@dilipbuildcon.in',
      passwordHash,
      name: 'Karan Malhotra',
      initials: 'KM',
      role: 'CONTRACTOR',
      level: null,
      companyName: 'Dilip Buildcon Ltd.',
      designation: 'Contracts Lead',
      packages: ['PKG-01'],
    },
    {
      id: 'usr-contractor-lt',
      email: 'suresh.iyer@lntinfra.in',
      passwordHash,
      name: 'Suresh Iyer',
      initials: 'SI',
      role: 'CONTRACTOR',
      level: null,
      companyName: 'Larsen & Toubro Infra',
      designation: 'Site Project Manager',
      packages: ['PKG-02'],
    },
    {
      id: 'usr-l1-nair',
      email: 'vikram.nair@nhai-pmu.in',
      passwordHash,
      name: 'Vikramaditya Nair',
      initials: 'VN',
      role: 'OFFICER',
      level: 1,
      companyName: 'NHAI PMU',
      designation: 'Level 1 – Package Engineer',
      packages: ['PKG-01', 'PKG-02'],
    },
    {
      id: 'usr-l1-verma',
      email: 'arjun.verma@nhai-pmu.in',
      passwordHash,
      name: 'Arjun Verma',
      initials: 'AV',
      role: 'OFFICER',
      level: 1,
      companyName: 'NHAI PMU',
      designation: 'Level 1 – Package Engineer',
      packages: ['PKG-03'],
    },
    {
      id: 'usr-l2-deshmukh',
      email: 'ananya.deshmukh@nhai-pmu.in',
      passwordHash,
      name: 'Ananya Deshmukh',
      initials: 'AD',
      role: 'OFFICER',
      level: 2,
      companyName: 'NHAI PMU',
      designation: 'Level 2 – Project Director',
      packages: ['PKG-01', 'PKG-02', 'PKG-03'],
    },
    {
      id: 'usr-l3-menon',
      email: 'sk.menon@nhai-pmu.in',
      passwordHash,
      name: 'S. K. Menon',
      initials: 'SM',
      role: 'OFFICER',
      level: 3,
      companyName: 'NHAI Head Office',
      designation: 'Level 3 – Chief Engineer',
      packages: ['PKG-01', 'PKG-02', 'PKG-03'],
    },
    {
      id: 'usr-admin',
      email: 'admin@nhai-pmu.in',
      passwordHash,
      name: 'Meera Kulkarni',
      initials: 'MK',
      role: 'ADMIN',
      level: null,
      companyName: 'NHAI PMU Admin',
      designation: 'System & Routing Admin',
      packages: ['PKG-01', 'PKG-02', 'PKG-03'],
    },
  ];

  for (const u of usersData) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: u,
      create: u,
    });
  }

  const packagesData = [
    { code: 'PKG-01', name: 'NH-44 Six-Laning (Km 120–168)' },
    { code: 'PKG-02', name: 'Ring Road Bypass Elevated Corridor' },
    { code: 'PKG-03', name: 'Expressway Interchange & ROB' },
  ];

  for (const p of packagesData) {
    await prisma.package.upsert({
      where: { code: p.code },
      update: p,
      create: p,
    });
  }

  const holidaysData = [
    { date: '2026-10-02', name: 'Gandhi Jayanti' },
    { date: '2026-11-08', name: 'Diwali (Regional)' },
    { date: '2026-11-24', name: 'Guru Nanak Jayanti' },
    { date: '2026-12-25', name: 'Christmas Day' },
  ];

  for (const h of holidaysData) {
    await prisma.holiday.upsert({
      where: { date: h.date },
      update: h,
      create: h,
    });
  }

  const categories = [
    'Payment Delay',
    'RFI / Inspection Delay',
    'Drawing Approval Delay',
    'Land / Site Hindrance',
    'Utility Shifting',
    'Extension of Time',
    'Other',
  ];

  for (const pkg of packagesData) {
    for (const cat of categories) {
      const l1 = pkg.code === 'PKG-03' ? 'usr-l1-verma' : 'usr-l1-nair';
      await prisma.routingRule.upsert({
        where: { packageCode_category: { packageCode: pkg.code, category: cat } },
        update: {},
        create: {
          packageCode: pkg.code,
          category: cat,
          l1OfficerId: l1,
          l2OfficerId: 'usr-l2-deshmukh',
          l3OfficerId: 'usr-l3-menon',
        },
      });
    }
  }

  await prisma.systemConfig.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      testClockIso: '2026-12-02T06:00:00.000Z',
      variantAMode: false,
    },
  });

  const existingGrievances = await prisma.grievance.count();
  if (existingGrievances === 0) {
    const grievances = [
      {
        id: 'GRV-2026-0001',
        packageCode: 'PKG-01',
        category: 'Payment Delay',
        subject: 'Running bill payment delayed — RA Bill #14',
        description:
          'Running Account Bill #14 for completed Pavement Quality Concrete (PQC) works from Km 124+000 to Km 129+500 was certified by the Authority Engineer on 12 Nov 2026. Disbursement has been pending beyond the contractual 15-day window.',
        amountInvolved: 14250000,
        relatedRef: 'RA-BILL-14 / AE-CERT-88',
        contractorId: 'usr-contractor-apco',
        contractorCompany: 'APCO Infratech Pvt. Ltd.',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 1,
        assignedOfficerId: 'usr-l1-nair',
        status: 'AwaitingContractor',
        submittedAt: new Date('2026-12-01T05:00:00Z'),
        ackDeadline: new Date('2026-12-03T12:30:00Z'),
        acknowledgedAt: new Date('2026-12-01T08:35:00Z'),
        originalDeadline: new Date('2026-12-10T12:30:00Z'),
        currentDeadline: new Date('2026-12-11T12:30:00Z'),
        pausedAt: new Date('2026-12-02T05:40:00Z'),
        pausedWorkingDays: 1,
      },
      {
        id: 'GRV-2026-0002',
        packageCode: 'PKG-02',
        category: 'RFI / Inspection Delay',
        subject: 'RFI inspection pending — Subgrade Layer Ch. 161+400',
        description:
          'Request for Inspection (RFI-PKG2-412) for compacted subgrade layer and field density test between Ch. 161+400 and Ch. 162+100 has remained uninspected for 4 days.',
        amountInvolved: null,
        relatedRef: 'RFI-PKG2-412',
        contractorId: 'usr-contractor-apco',
        contractorCompany: 'APCO Infratech Pvt. Ltd.',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 1,
        assignedOfficerId: 'usr-l1-nair',
        status: 'UnderReview',
        submittedAt: new Date('2026-12-02T04:15:00Z'),
        ackDeadline: new Date('2026-12-04T12:30:00Z'),
        acknowledgedAt: new Date('2026-12-02T06:00:00Z'),
        originalDeadline: new Date('2026-12-10T12:30:00Z'),
        currentDeadline: new Date('2026-12-10T12:30:00Z'),
      },
      {
        id: 'GRV-2026-0003',
        packageCode: 'PKG-01',
        category: 'Drawing Approval Delay',
        subject: 'Drawing approval delay — Major Bridge Pier P4 Cap',
        description:
          'GFC structural drawings for Pier P4 cap and bearing pedestals submitted on 28 Oct 2026 remain pending proof check approval after L1 SLA elapsed; auto-escalated to Level 2.',
        amountInvolved: null,
        relatedRef: 'DRG-NH44-MB-P4',
        contractorId: 'usr-contractor-apco',
        contractorCompany: 'APCO Infratech Pvt. Ltd.',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 2,
        assignedOfficerId: 'usr-l2-deshmukh',
        status: 'UnderReview',
        submittedAt: new Date('2026-11-20T05:30:00Z'),
        ackDeadline: new Date('2026-11-23T12:30:00Z'),
        acknowledgedAt: new Date('2026-11-21T07:00:00Z'),
        originalDeadline: new Date('2026-11-28T12:30:00Z'),
        currentDeadline: new Date('2026-12-03T12:30:00Z'),
      },
      {
        id: 'GRV-2026-0004',
        packageCode: 'PKG-03',
        category: 'Land / Site Hindrance',
        subject: 'Land handover issue — Toll Plaza Approach Stretch Km 182–184',
        description:
          'Encumbrance-free Right of Way (RoW) for 1.8 km toll plaza approach stretch has not been handed over due to pending revenue compensation disbursement.',
        amountInvolved: 38500000,
        relatedRef: 'ROW-PKG3-KM182',
        contractorId: 'usr-contractor-apco',
        contractorCompany: 'APCO Infratech Pvt. Ltd.',
        l1OfficerId: 'usr-l1-verma',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 3,
        assignedOfficerId: 'usr-l3-menon',
        status: 'Breached',
        submittedAt: new Date('2026-11-10T06:00:00Z'),
        ackDeadline: new Date('2026-11-12T12:30:00Z'),
        acknowledgedAt: new Date('2026-11-11T05:00:00Z'),
        originalDeadline: new Date('2026-11-19T12:30:00Z'),
        currentDeadline: new Date('2026-11-28T12:30:00Z'),
      },
      {
        id: 'GRV-2026-0005',
        packageCode: 'PKG-01',
        category: 'Utility Shifting',
        subject: 'Utility shifting clearance for 33kV line',
        description:
          'Joint estimate and shutdown permit for shifting 33kV overhead distribution feeder at Ch. 136+800 approved and completed with DISCOM coordination.',
        amountInvolved: 2840000,
        relatedRef: 'UTIL-33KV-136',
        contractorId: 'usr-contractor-apco',
        contractorCompany: 'APCO Infratech Pvt. Ltd.',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 1,
        assignedOfficerId: 'usr-l1-nair',
        status: 'Resolved',
        submittedAt: new Date('2026-11-18T05:00:00Z'),
        ackDeadline: new Date('2026-11-20T12:30:00Z'),
        acknowledgedAt: new Date('2026-11-18T09:00:00Z'),
        originalDeadline: new Date('2026-11-26T12:30:00Z'),
        currentDeadline: new Date('2026-11-26T12:30:00Z'),
        resolvedAt: new Date('2026-11-25T10:30:00Z'),
        autoCloseDeadline: new Date('2026-12-09T12:30:00Z'),
        resolutionReply:
          'DISCOM shutdown executed on 24 Nov 2026; 33kV line shifted to underground duct. Site cleared for embankment widening.',
      },
      {
        id: 'GRV-2026-0006',
        packageCode: 'PKG-01',
        category: 'Drawing Approval Delay',
        subject: 'Culvert GAD revision pending — Ch. 142+300',
        description:
          'General Arrangement Drawing (GAD) Rev-02 for Box Culvert at Ch. 142+300 was submitted on 05 Nov 2026 following hydraulic recalculation. Proof-check approval is pending.',
        amountInvolved: null,
        relatedRef: 'DRG-NH44-BC-142-R2',
        contractorId: 'usr-contractor-dbl',
        contractorCompany: 'Dilip Buildcon Ltd.',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 1,
        assignedOfficerId: 'usr-l1-nair',
        status: 'UnderReview',
        submittedAt: new Date('2026-11-20T06:00:00Z'),
        ackDeadline: new Date('2026-11-22T12:30:00Z'),
        acknowledgedAt: new Date('2026-11-21T10:30:00Z'),
        originalDeadline: new Date('2026-11-30T12:30:00Z'),
        currentDeadline: new Date('2026-11-30T12:30:00Z'),
      },
      {
        id: 'GRV-2026-0008',
        packageCode: 'PKG-02',
        category: 'RFI / Inspection Delay',
        subject: 'Pier cap reinforcement RFI — Elevated Viaduct P19',
        description:
          'Reinforcement bar bending inspection for Pier P19 cap ready since 29 Nov; awaiting joint sign-off from Resident Engineer before concrete pour.',
        amountInvolved: null,
        relatedRef: 'RFI-PKG2-P19',
        contractorId: 'usr-contractor-lt',
        contractorCompany: 'Larsen & Toubro Infra',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 1,
        assignedOfficerId: 'usr-l1-nair',
        status: 'Submitted',
        submittedAt: new Date('2026-11-29T07:00:00Z'),
        ackDeadline: new Date('2026-12-01T12:30:00Z'),
        originalDeadline: new Date('2026-12-08T12:30:00Z'),
        currentDeadline: new Date('2026-12-08T12:30:00Z'),
      },
      {
        id: 'GRV-2026-0009',
        packageCode: 'PKG-02',
        category: 'Extension of Time',
        subject: 'Extension of Time claim for monsoon inundation',
        description:
          'Interim EOT-02 application for 22 days due to unprecedented flooding in Yamuna floodplain section.',
        amountInvolved: 4500000,
        relatedRef: 'EOT-PKG2-02',
        contractorId: 'usr-contractor-apco',
        contractorCompany: 'APCO Infratech Pvt. Ltd.',
        l1OfficerId: 'usr-l1-nair',
        l2OfficerId: 'usr-l2-deshmukh',
        l3OfficerId: 'usr-l3-menon',
        currentLevel: 1,
        assignedOfficerId: 'usr-l1-nair',
        status: 'Closed',
        submittedAt: new Date('2026-10-12T06:00:00Z'),
        ackDeadline: new Date('2026-10-14T12:30:00Z'),
        acknowledgedAt: new Date('2026-10-13T05:00:00Z'),
        originalDeadline: new Date('2026-10-21T12:30:00Z'),
        currentDeadline: new Date('2026-10-21T12:30:00Z'),
        resolvedAt: new Date('2026-10-19T11:00:00Z'),
        closedAt: new Date('2026-10-22T09:00:00Z'),
        rating: 5,
        resolutionReply:
          'EOT of 18 days recommended and approved by Competent Authority under Clause 8.4.',
      },
    ];

    for (const g of grievances) {
      await prisma.grievance.create({ data: g });
    }

    await prisma.communication.create({
      data: {
        grievanceId: 'GRV-2026-0001',
        authorId: 'usr-l1-nair',
        authorLabel: 'Vikramaditya Nair (Level 1 – Package Engineer)',
        message:
          'Please upload the updated GST TDS reconciliation statement and PFMS vendor bank verification letter so finance can release the certified ₹1,42,50,000 tranche. SLA clock is paused until your response.',
        type: 'info_request',
        createdAt: new Date('2026-12-02T05:40:00Z'),
      },
    });

    await prisma.internalNote.createMany({
      data: [
        {
          grievanceId: 'GRV-2026-0001',
          authorId: 'usr-l1-nair',
          authorLabel: 'Vikramaditya Nair (L1)',
          text: 'Finance flagged mismatch in GST TDS certificate serial number. Requested vendor bank verification before pushing batch.',
          attachmentName: 'Finance_Query_Memo_14.pdf',
          createdAt: new Date('2026-12-01T11:30:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0006',
          authorId: 'usr-l1-nair',
          authorLabel: 'Vikramaditya Nair (L1)',
          text: 'Followed up with Structures Design Consultant; proof-check comments expected by tomorrow 14:00 IST. Attached internal hydraulic check sheet.',
          attachmentName: 'Hydraulic_Check_Internal_142.xlsx',
          createdAt: new Date('2026-11-29T09:50:00Z'),
        },
      ],
    });

    await prisma.timelineEvent.createMany({
      data: [
        {
          grievanceId: 'GRV-2026-0001',
          status: 'Submitted',
          detail: 'Filed by APCO Infratech Pvt. Ltd.',
          actor: 'R. Sharma',
          timestamp: new Date('2026-12-01T05:00:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0001',
          status: 'Acknowledged',
          detail: 'Grievance acknowledged within 2-day SLA',
          actor: 'V. Nair',
          timestamp: new Date('2026-12-01T08:35:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0001',
          status: 'Awaiting Contractor',
          detail: 'Additional GST TDS & PFMS docs requested',
          actor: 'V. Nair',
          timestamp: new Date('2026-12-02T05:40:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0006',
          status: 'Submitted',
          detail: 'Filed by Dilip Buildcon Ltd.',
          actor: 'Dilip Buildcon',
          timestamp: new Date('2026-11-20T06:00:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0006',
          status: 'Under Review',
          detail: 'Technical review started',
          actor: 'V. Nair',
          timestamp: new Date('2026-11-22T04:45:00Z'),
        },
      ],
    });

    await prisma.notificationOutbox.createMany({
      data: [
        {
          grievanceId: 'GRV-2026-0001',
          channel: 'In-App & Email',
          recipientUserId: 'usr-contractor-apco',
          recipientEmail: 'rajesh.sharma@apcoinfra.in',
          recipientRole: 'CONTRACTOR',
          title: 'Clarification Requested — GRV-2026-0001',
          body: 'Vikramaditya Nair requested GST TDS reconciliation & PFMS verification letter. SLA clock paused.',
          createdAt: new Date('2026-12-02T05:40:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0008',
          channel: 'In-App',
          recipientUserId: 'usr-l1-nair',
          recipientEmail: 'vikram.nair@nhai-pmu.in',
          recipientRole: 'OFFICER',
          title: 'Acknowledgement Due Today — GRV-2026-0008',
          body: '2-working-day acknowledgement SLA expires today at 18:00 IST for Larsen & Toubro Infra.',
          createdAt: new Date('2026-12-01T04:00:00Z'),
        },
      ],
    });

    await prisma.officerLeave.create({
      data: {
        officerId: 'usr-l1-verma',
        level: 1,
        fromDate: '2026-12-04',
        toDate: '2026-12-08',
        alternateOfficerId: 'usr-l1-nair',
        reason: 'Annual Leave',
      },
    });

    await prisma.auditLog.createMany({
      data: [
        {
          grievanceId: 'GRV-2026-0001',
          actorId: 'usr-l1-nair',
          actorLabel: 'Vikramaditya Nair (L1)',
          action: 'Clock Paused',
          field: 'status',
          oldValue: 'Under Review',
          newValue: 'Awaiting Contractor',
          createdAt: new Date('2026-12-02T05:40:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0003',
          actorLabel: 'System SLA Engine',
          action: 'Auto-Escalation',
          field: 'currentLevel',
          oldValue: 'Level 1',
          newValue: 'Level 2',
          createdAt: new Date('2026-11-28T12:35:00Z'),
        },
        {
          grievanceId: 'GRV-2026-0004',
          actorLabel: 'System SLA Engine',
          action: 'SLA Breach',
          field: 'status',
          oldValue: 'Under Review (L3)',
          newValue: 'Breached',
          createdAt: new Date('2026-11-28T12:35:00Z'),
        },
      ],
    });
  }

  console.log('Seed completed.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error(err);
      await prisma.$disconnect();
      process.exit(1);
    });
}

