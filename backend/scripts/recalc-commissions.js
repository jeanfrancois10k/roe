/**
 * Recalcule l'historique des transactions COMMISSION avec le taux défini
 * par l'admin pour chaque vendeur (`Vendor.defaultCommissionRate`).
 *
 * - Lecture seule par défaut (dry-run).
 * - Écriture uniquement avec `--apply` (ou APPLY=1).
 * - Idempotent : ne met à jour que les lignes dont le montant ou la description diffère.
 * - Ne touche pas aux soldes vendeurs : la commission est une écriture de suivi,
 *   `balanceBefore` / `balanceAfter` restent inchangés.
 *
 * Usage :
 *   node scripts/recalc-commissions.js            # dry-run
 *   node scripts/recalc-commissions.js --apply    # écriture
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply') || process.env.APPLY === '1';

function extractTicketNumber(description) {
  const match = String(description || '').match(/sur Vente\s+(\S+)/i);
  return match ? match[1] : null;
}

function round2(value) {
  return Number(Number(value).toFixed(2));
}

async function main() {
  const txs = await prisma.transaction.findMany({
    where: { type: 'COMMISSION' },
    select: {
      id: true,
      reference: true,
      description: true,
      amount: true,
      vendorId: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  const ticketNumbers = [...new Set(txs.map((tx) => extractTicketNumber(tx.description)).filter(Boolean))];

  const tickets = await prisma.ticket.findMany({
    where: { ticketNumber: { in: ticketNumbers } },
    select: {
      ticketNumber: true,
      totalAmount: true,
      status: true,
      vendorId: true,
      vendor: { select: { vendorCode: true, defaultCommissionRate: true } },
    },
  });

  const ticketByNumber = new Map(tickets.map((ticket) => [ticket.ticketNumber, ticket]));

  let matched = 0;
  let missing = 0;
  let amountChanges = 0;
  let descriptionChanges = 0;
  let oldSum = 0;
  let newSum = 0;

  const updates = [];
  const missingSamples = [];
  const byVendor = new Map();
  const statusCounts = {};

  for (const tx of txs) {
    const ticketNumber = extractTicketNumber(tx.description);
    const ticket = ticketNumber ? ticketByNumber.get(ticketNumber) : null;
    const oldAmount = Number(tx.amount);
    oldSum += oldAmount;

    if (!ticket) {
      missing++;
      if (missingSamples.length < 10) {
        missingSamples.push({ reference: tx.reference, description: tx.description });
      }
      continue;
    }

    matched++;
    statusCounts[ticket.status] = (statusCounts[ticket.status] || 0) + 1;

    const rate = Number(ticket.vendor?.defaultCommissionRate ?? 5);
    const newAmount = round2((Number(ticket.totalAmount) * rate) / 100);
    const newDescription = `Commission ${rate}% sur Vente ${ticket.ticketNumber}`;
    newSum += newAmount;

    const vendorCode = ticket.vendor?.vendorCode || 'N/A';
    const vendorEntry = byVendor.get(vendorCode) || {
      vendorCode,
      rate,
      count: 0,
      oldSum: 0,
      newSum: 0,
      changed: 0,
    };
    vendorEntry.count++;
    vendorEntry.oldSum = round2(vendorEntry.oldSum + oldAmount);
    vendorEntry.newSum = round2(vendorEntry.newSum + newAmount);
    byVendor.set(vendorCode, vendorEntry);

    const amountChanged = Math.abs(newAmount - oldAmount) > 0.001;
    const descriptionChanged = String(tx.description) !== newDescription;

    if (amountChanged) amountChanges++;
    if (descriptionChanged) descriptionChanges++;

    if (amountChanged || descriptionChanged) {
      vendorEntry.changed++;
      updates.push({
        id: tx.id,
        reference: tx.reference,
        oldAmount,
        newAmount,
        oldDescription: tx.description,
        newDescription,
        status: ticket.status,
      });
    }
  }

  const summary = {
    mode: APPLY ? 'APPLY' : 'DRY_RUN',
    totals: {
      commissions: txs.length,
      matched,
      missing,
      updates: updates.length,
      amountChanges,
      descriptionChanges,
    },
    sums: {
      oldSum: round2(oldSum),
      newSum: round2(newSum),
      delta: round2(newSum - oldSum),
    },
    ticketStatus: statusCounts,
    byVendor: [...byVendor.values()].sort((a, b) => b.newSum - a.newSum),
    missingSamples,
    sampleUpdates: updates.slice(0, 10),
  };

  console.log(JSON.stringify(summary, null, 2));

  if (!APPLY || updates.length === 0) {
    return;
  }

  const CHUNK_SIZE = 100;
  let applied = 0;

  for (let index = 0; index < updates.length; index += CHUNK_SIZE) {
    const chunk = updates.slice(index, index + CHUNK_SIZE);
    await prisma.$transaction(
      chunk.map((update) =>
        prisma.transaction.update({
          where: { id: update.id },
          data: {
            amount: update.newAmount,
            description: update.newDescription,
          },
        }),
      ),
    );
    applied += chunk.length;
    console.error(`[recalc-commissions] ${applied}/${updates.length} mises à jour`);
  }

  await prisma.auditLog.create({
    data: {
      action: 'COMMISSION_HISTORY_RECALCULATED',
      resource: 'Transaction:COMMISSION',
      oldPayload: {
        count: updates.length,
        totalBefore: round2(summary.sums.oldSum),
      },
      newPayload: {
        count: updates.length,
        totalAfter: round2(summary.sums.newSum),
        delta: round2(summary.sums.newSum - summary.sums.oldSum),
        perVendor: [...byVendor.values()],
      },
    },
  });

  console.log(
    JSON.stringify(
      {
        mode: 'APPLIED',
        applied,
        totalBefore: round2(summary.sums.oldSum),
        totalAfter: round2(summary.sums.newSum),
        delta: round2(summary.sums.newSum - summary.sums.oldSum),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
