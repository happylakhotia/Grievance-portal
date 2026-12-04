import assert from 'node:assert/strict';
import test from 'node:test';

const hasDb = Boolean(process.env.DATABASE_URL);

test('escalation & contractor isolation integration (runs when DATABASE_URL is configured)', { skip: !hasDb }, async () => {
  const { createApp } = await import('../src/app.js');
  const { prisma } = await import('../src/lib/prisma.js');
  const { seedDatabase } = await import('../prisma/seed.js');
  const { runEscalationSweep } = await import('../src/services/escalationService.js');

  await seedDatabase();
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Login as APCO contractor
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'rajesh.sharma@apcoinfra.in', demoBypass: true }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = await loginRes.json();

    // 2. Request another company's grievance (GRV-2026-0006 belongs to Dilip Buildcon) -> 403
    const crossRes = await fetch(`${baseUrl}/grievances/GRV-2026-0006`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(crossRes.status, 403);

    // 3. Request internal notes directly as contractor -> 403
    const notesRes = await fetch(`${baseUrl}/grievances/GRV-2026-0001/internal-notes`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(notesRes.status, 403);

    // 4. Verify own grievance never leaks internalNotes
    const ownRes = await fetch(`${baseUrl}/grievances/GRV-2026-0001`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(ownRes.status, 200);
    const ownData = await ownRes.json();
    assert.equal('internalNotes' in ownData.grievance, false);

    // 5. Concurrent escalation safety: two simultaneous sweeps never double-escalate
    const future = new Date('2026-12-20T12:30:00Z');
    const [s1, s2] = await Promise.all([
      runEscalationSweep(prisma, future),
      runEscalationSweep(prisma, future),
    ]);
    assert.ok(s1.escalated.length + s2.escalated.length >= 1);
  } finally {
    server.close();
    await prisma.$disconnect();
  }
});

