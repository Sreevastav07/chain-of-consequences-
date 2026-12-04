import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const outPublic = path.resolve('public/chain-of-consequences-kids-guide.pdf');
fs.mkdirSync(path.dirname(outPublic), { recursive: true });

const doc = new PDFDocument({
  size: 'LETTER', // 612 x 792
  margins: { top: 36, bottom: 24, left: 48, right: 48 },
  info: {
    Title: 'Chain of Consequences — Kid-Friendly Illustrated Guide',
    Author: 'Chain of Consequences',
    Subject: 'How open-source projects coordinate like magic dominoes',
  },
});

const stream = fs.createWriteStream(outPublic);
doc.pipe(stream);

const C = {
  navy: '#0F172A',
  slate: '#334155',
  muted: '#64748B',
  lightBg: '#F8FAFC',
  border: '#CBD5E1',
  sky: '#0284C7',
  skyBg: '#E0F2FE',
  amber: '#D97706',
  amberBg: '#FEF3C7',
  emerald: '#059669',
  emeraldBg: '#D1FAE5',
  rose: '#E11D48',
  roseBg: '#FFE4E6',
  indigo: '#4F46E5',
  indigoBg: '#EEF2FF',
  white: '#FFFFFF',
};

function drawPageFooter(pageNum, totalPages) {
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(C.muted)
    .text('Chain of Consequences · Kid-Friendly Illustrated Guide', 48, 748, {
      width: 360,
      align: 'left',
      lineBreak: false,
    });
  doc.text(`Page ${pageNum} of ${totalPages}`, 430, 748, {
    width: 134,
    align: 'right',
    lineBreak: false,
  });
}

function drawRoundedBox(x, y, w, h, fill, stroke, radius = 10) {
  doc.save();
  doc.roundedRect(x, y, w, h, radius);
  if (fill && stroke) {
    doc.fillAndStroke(fill, stroke);
  } else if (fill) {
    doc.fill(fill);
  } else if (stroke) {
    doc.stroke(stroke);
  }
  doc.restore();
}

function drawArrow(x1, y1, x2, y2, color, width = 2.5) {
  doc.save();
  doc.strokeColor(color).lineWidth(width);
  doc.moveTo(x1, y1).lineTo(x2, y2).stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 8;
  doc.fillColor(color);
  doc
    .moveTo(x2, y2)
    .lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6))
    .lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6))
    .closePath()
    .fill();
  doc.restore();
}

function drawHeaderBanner(kicker, title, subtitle) {
  drawRoundedBox(48, 38, 516, 88, C.navy, null, 12);
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor('#38BDF8')
    .text(kicker.toUpperCase(), 66, 52, { width: 480, lineBreak: false });
  doc
    .font('Helvetica-Bold')
    .fontSize(18.5)
    .fillColor(C.white)
    .text(title, 66, 69, { width: 480, lineBreak: false });
  doc
    .font('Helvetica')
    .fontSize(10.5)
    .fillColor('#CBD5E1')
    .text(subtitle, 66, 97, { width: 480, lineBreak: false });
}

// ============================================================================
// PAGE 1: THE BIG IDEA (LEGO BRICKS & MAGIC DOMINOES)
// ============================================================================
drawHeaderBanner(
  'Chapter 1 · The Big Idea',
  'Chain of Consequences: Magic Dominoes for Code!',
  'How apps help each other fix bugs automatically, without waiting around.'
);

doc
  .font('Helvetica-Bold')
  .fontSize(14)
  .fillColor(C.navy)
  .text('Imagine Everyone Is Building With LEGO Bricks!', 48, 148);

doc
  .font('Helvetica')
  .fontSize(11)
  .fillColor(C.slate)
  .text(
    'On the internet, programmers share free code called open-source software. Just like LEGO builders, one team makes a tiny useful piece, and lots of other teams snap that piece into their own projects!',
    48,
    172,
    { width: 516, lineGap: 4 }
  );

// Illustration: Library A -> Project B -> Project C Domino Cards
const cardY = 230;
const cardW = 152;
const cardH = 128;

// Card 1: Library A
drawRoundedBox(48, cardY, cardW, cardH, C.roseBg, C.rose, 10);
doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.rose).text('UPSTREAM MAKER', 60, cardY + 14);
doc.font('Helvetica-Bold').fontSize(14).fillColor(C.navy).text('Library A', 60, cardY + 30);
doc
  .font('Helvetica')
  .fontSize(9.5)
  .fillColor(C.slate)
  .text('Makes the special LEGO wheels that everyone uses.', 60, cardY + 52, {
    width: 128,
    lineGap: 3,
  });
doc
  .font('Courier-Bold')
  .fontSize(8.5)
  .fillColor(C.rose)
  .text('v2.0.0-security!', 60, cardY + 102);

drawArrow(204, cardY + 64, 226, cardY + 64, C.amber, 3);

// Card 2: Project B
drawRoundedBox(230, cardY, cardW, cardH, C.amberBg, C.amber, 10);
doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.amber).text('MIDDLE BUILDER', 242, cardY + 14);
doc.font('Helvetica-Bold').fontSize(14).fillColor(C.navy).text('Project B', 242, cardY + 30);
doc
  .font('Helvetica')
  .fontSize(9.5)
  .fillColor(C.slate)
  .text('Builds a Race Car using Library A wheels. Offers a 0.50 ETH reward!', 242, cardY + 52, {
    width: 128,
    lineGap: 3,
  });
doc
  .font('Courier-Bold')
  .fontSize(8.5)
  .fillColor(C.amber)
  .text('Escrow: 0.50 ETH', 242, cardY + 102);

drawArrow(386, cardY + 64, 408, cardY + 64, C.emerald, 3);

// Card 3: Project C
drawRoundedBox(412, cardY, cardW, cardH, C.emeraldBg, C.emerald, 10);
doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.emerald).text('DOWNSTREAM TEAM', 424, cardY + 14);
doc.font('Helvetica-Bold').fontSize(14).fillColor(C.navy).text('Project C', 424, cardY + 30);
doc
  .font('Helvetica')
  .fontSize(9.5)
  .fillColor(C.slate)
  .text('Runs the Race Track. Only wakes up AFTER Project B is fixed!', 424, cardY + 52, {
    width: 128,
    lineGap: 3,
  });
doc
  .font('Courier-Bold')
  .fontSize(8.5)
  .fillColor(C.emerald)
  .text('Chained: 0.20 ETH', 424, cardY + 102);

// Problem vs Solution section
drawRoundedBox(48, 380, 248, 165, C.lightBg, C.border, 10);
doc.font('Helvetica-Bold').fontSize(12).fillColor(C.rose).text('The Old Problem', 64, 396);
doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(C.slate)
  .text(
    'Suppose Library A discovers a crack in its LEGO wheels! It releases a fixed wheel, but:\n\n• Project B might not notice right away.\n• Nobody has a ready-to-go prize jar to pay a helper to swap the wheels.\n• Project C has no clue when Project B is safe again!',
    64,
    418,
    { width: 216, lineGap: 3 }
  );

drawRoundedBox(316, 380, 248, 165, C.skyBg, C.sky, 10);
doc.font('Helvetica-Bold').fontSize(12).fillColor(C.sky).text('Our Magic Solution!', 332, 396);
doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(C.navy)
  .text(
    'Chain of Consequences lets teams set up smart, unbreakable promises BEFORE anything goes wrong:\n\n1. Put reward coins in a locked piggy bank.\n2. Watch Library A automatically.\n3. Pay the helper the moment the fix lands, then tip over Project C like a domino!',
    332,
    418,
    { width: 216, lineGap: 3 }
  );

// Bottom fun callout
drawRoundedBox(48, 566, 516, 150, '#FEFCE8', '#EAB308', 10);
doc.font('Helvetica-Bold').fontSize(12).fillColor('#854D0E').text('What Does "DAG" Mean?', 66, 582);
doc
  .font('Helvetica')
  .fontSize(10.5)
  .fillColor(C.slate)
  .text(
    'You will see the funny word DAG (Directed Acyclic Graph) in the app. Don\'t let the big name scare you!\n\n• "Directed" just means the arrows point one way (from Wheel Maker -> Car -> Track).\n• "Acyclic" means the arrows never loop back in a silly circle (a wheel doesn\'t depend on the car!).\n• "Graph" just means a map of circles and arrows!',
    66,
    604,
    { width: 480, lineGap: 3.5 }
  );

drawPageFooter(1, 5);

// ============================================================================
// PAGE 2: THE 4 MAGIC HELPERS (FOUR-LAYER ARCHITECTURE)
// ============================================================================
doc.addPage();
drawHeaderBanner(
  'Chapter 2 · Inside The Machine',
  'Meet the 4 Helpers Who Run the Protocol',
  'Each helper has one clear job so nobody can cheat or drop the ball.'
);

const layers = [
  {
    num: '1',
    name: 'The Map Board (Ecosystem Graph & UI)',
    tech: 'React Flow + Dark Workbench',
    color: C.sky,
    bg: C.skyBg,
    h: 112,
    desc: 'This is the screen you look at! It draws Library A, Project B, and Project C with glowing arrows. When a reward turns on, the arrow glows AMBER. When the reward is paid, it glows GREEN. You can also add new projects and write new rules here.',
  },
  {
    num: '2',
    name: 'The Honest Postman (Event Adapter & Oracle)',
    tech: 'Express Server + HMAC + EIP-712',
    color: C.indigo,
    bg: C.indigoBg,
    h: 112,
    desc: 'GitHub sends letters (called webhooks) when a project ships new code or merges a fix. The Honest Postman checks the secret wax seal on the envelope so no trickster can fake a letter, then signs a special permission slip with his digital pen.',
  },
  {
    num: '3',
    name: 'The Robot Judge & Piggy Bank (Smart Contracts)',
    tech: 'DependencyRegistry · CommitmentEngine · EscrowVault',
    color: C.amber,
    bg: C.amberBg,
    h: 132,
    desc: 'Three tiny robot programs live on the blockchain:\n• Phonebook (DependencyRegistry): Remembers every project\'s nickname and boss.\n• Piggy Bank (EscrowVault): Holds the ETH coins safely until the work is done.\n• Rule Robot (CommitmentEngine): Checks the Postman\'s signature and unlocks coins!',
  },
  {
    num: '4',
    name: 'The Domino Pusher (Chained Automation Relayer)',
    tech: 'Background Event Worker',
    color: C.emerald,
    bg: C.emeraldBg,
    h: 112,
    desc: 'This helper sits next to the Rule Robot with binoculars. The exact millisecond Project B finishes and pays out, the Domino Pusher shouts "Next!" and wakes up Project C\'s rule automatically—no human clicking required!',
  },
];

let ly = 144;
for (const layer of layers) {
  drawRoundedBox(48, ly, 516, layer.h, C.white, C.border, 10);
  drawRoundedBox(62, ly + 15, 36, 36, layer.bg, layer.color, 8);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(layer.color).text(layer.num, 62, ly + 24, {
    width: 36,
    align: 'center',
  });

  doc.font('Helvetica-Bold').fontSize(12.5).fillColor(C.navy).text(layer.name, 112, ly + 14);
  doc.font('Courier').fontSize(8.5).fillColor(C.muted).text(layer.tech, 112, ly + 31);
  doc
    .font('Helvetica')
    .fontSize(9.8)
    .fillColor(C.slate)
    .text(layer.desc, 112, ly + 47, { width: 436, lineGap: 2.8 });

  ly += layer.h + 12;
}

drawRoundedBox(48, ly + 4, 516, 54, C.lightBg, C.border, 8);
doc
  .font('Helvetica-Bold')
  .fontSize(10.5)
  .fillColor(C.navy)
  .text('Why split it into 4 helpers?', 64, ly + 14);
doc
  .font('Helvetica')
  .fontSize(9.8)
  .fillColor(C.slate)
  .text(
    'Because the Map Board only draws pictures, the Postman only checks mail, and the Piggy Bank only opens for real math signatures!',
    64,
    ly + 31,
    { width: 484 }
  );

drawPageFooter(2, 5);

// ============================================================================
// PAGE 3: THE MAGIC PROMISE FORMULA (WHEN / IF / THEN) & 4 MOODS
// ============================================================================
doc.addPage();
drawHeaderBanner(
  'Chapter 3 · The Rule Book',
  'The Magic Promise Formula: WHEN / IF / THEN',
  'Just like a chore chart: WHEN something happens, IF you finish, THEN earn a prize!'
);

// WHEN / IF / THEN Columns
const colY = 144;
const colW = 162;

drawRoundedBox(48, colY, colW, 134, C.skyBg, C.sky, 10);
doc.font('Helvetica-Bold').fontSize(13).fillColor(C.sky).text('1. WHEN', 62, colY + 14);
doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(C.navy)
  .text(
    'An upstream library makes a big announcement:\n\n• CRITICAL_RELEASE\n• SECURITY_ADVISORY\n• COMMITMENT_SETTLED',
    62,
    colY + 36,
    { width: 134, lineGap: 3 }
  );

drawRoundedBox(225, colY, colW, 134, C.amberBg, C.amber, 10);
doc.font('Helvetica-Bold').fontSize(13).fillColor(C.amber).text('2. IF', 239, colY + 14);
doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(C.navy)
  .text(
    'A friendly coder sends a Pull Request fix AND the project\'s authorized boss clicks Approve & Merge!',
    239,
    colY + 36,
    { width: 134, lineGap: 3.5 }
  );

drawRoundedBox(402, colY, colW, 134, C.emeraldBg, C.emerald, 10);
doc.font('Helvetica-Bold').fontSize(13).fillColor(C.emerald).text('3. THEN', 416, colY + 14);
doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(C.navy)
  .text(
    'The Rule Robot picks one of 3 super-actions:\n\n• RELEASE_BOUNTY\n• PAUSE_STREAM\n• EMIT_SIGNAL',
    416,
    colY + 36,
    { width: 134, lineGap: 3 }
  );

// Explain the 3 Action Hooks
doc
  .font('Helvetica-Bold')
  .fontSize(13)
  .fillColor(C.navy)
  .text('The 3 Super-Actions (Action Hooks)', 48, 298);

const hooks = [
  {
    name: 'RELEASE_BOUNTY',
    text: 'Opens the EscrowVault piggy bank and sends the locked ETH reward straight to the coder who fixed the bug!',
    color: C.emerald,
  },
  {
    name: 'PAUSE_STREAM',
    text: 'Hits the PAUSE button on a monthly allowance drip so a project stops paying for broken software until it gets fixed.',
    color: C.rose,
  },
  {
    name: 'EMIT_SIGNAL',
    text: 'Rings an on-chain alarm bell so other downstream projects wake up and start their own safety checks.',
    color: C.sky,
  },
];

let hy = 320;
for (const h of hooks) {
  drawRoundedBox(48, hy, 516, 48, C.lightBg, C.border, 8);
  doc.font('Courier-Bold').fontSize(10).fillColor(h.color).text(h.name, 62, hy + 10);
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(C.slate)
    .text(h.text, 62, hy + 25, { width: 488 });
  hy += 56;
}

// Explain the 4 Moods (CommitmentStatus)
doc
  .font('Helvetica-Bold')
  .fontSize(13)
  .fillColor(C.navy)
  .text('The 4 Moods of Every Promise (State Machine)', 48, 502);

const moods = [
  {
    badge: 'PENDING',
    color: C.sky,
    bg: C.skyBg,
    desc: 'Promise is written & coins are locked in the piggy bank. Waiting quietly for news.',
  },
  {
    badge: 'TRIGGERED',
    color: C.amber,
    bg: C.amberBg,
    desc: 'Alarm went off! Library A shipped a critical fix. The bounty is LIVE for any helper!',
  },
  {
    badge: 'EXECUTED',
    color: C.emerald,
    bg: C.emeraldBg,
    desc: 'Fix PR was merged! Coins paid to the helper, and the next domino can now tip over.',
  },
  {
    badge: 'CANCELLED',
    color: C.rose,
    bg: C.roseBg,
    desc: 'Never triggered! The creator cancelled the rule and got all their ETH coins refunded.',
  },
];

let my = 524;
for (let i = 0; i < moods.length; i++) {
  const m = moods[i];
  const mx = i % 2 === 0 ? 48 : 312;
  const rowY = my + Math.floor(i / 2) * 94;
  drawRoundedBox(mx, rowY, 252, 82, m.bg, m.color, 9);
  doc.font('Courier-Bold').fontSize(11).fillColor(m.color).text(m.badge, mx + 14, rowY + 12);
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(C.navy)
    .text(m.desc, mx + 14, rowY + 32, { width: 224, lineGap: 3 });
}

drawPageFooter(3, 5);

// ============================================================================
// PAGE 4: HOW WE STOP TRICKSTERS (HMAC, EIP-712, KECCAK256)
// ============================================================================
doc.addPage();
drawHeaderBanner(
  'Chapter 4 · Pirate-Proof Security',
  'How Secret Math Stops Pirates & Tricksters!',
  'Inside the Inspector tab, you can actually watch these locks work in real time.'
);

const locks = [
  {
    title: 'Lock #1: The Secret Wax Seal (X-Hub-Signature-256)',
    tag: 'Stops Fake GitHub Letters!',
    color: C.rose,
    bg: C.roseBg,
    h: 170,
    body: 'Imagine a naughty pirate tries to mail a fake letter saying "Library A broke! Give me money!"\n\nGitHub and our Honest Postman share a secret password. Before GitHub sends a letter, it mixes the letter with the password to create an HMAC-SHA256 wax seal. If a pirate changes even ONE letter, the wax seal doesn\'t match! Our server slams the door with "HTTP 401 Rejected". (Try the "Test Invalid Signature" checkbox in the Inspector tab to see it happen!)',
  },
  {
    title: 'Lock #2: The Magic Permission Slip (EIP-712 & ECDSA.recover)',
    tag: 'Stops Reusing Old Slips!',
    color: C.indigo,
    bg: C.indigoBg,
    h: 196,
    body: 'Once the wax seal passes, the Honest Postman writes a super-detailed permission slip called an EIP-712 Typed Data Attestation. It stamps:\n• The app name ("ChainOfConsequences") and version ("1")\n• The exact game board number (chainId: 11155111) and contract address\n• A one-time ticket number (nonce) so nobody can photocopy and replay an old slip!\n\nThen the Robot Judge uses ECDSA.recover—a math trick that checks the Postman\'s digital handwriting!',
  },
  {
    title: 'Lock #3: The Magic Blender Nicknames (keccak256)',
    tag: 'Saves Blockchain Space!',
    color: C.sky,
    bg: C.skyBg,
    h: 162,
    body: 'Storing long website names like "github.com/org/library-a" on a blockchain costs lots of gas money. So DependencyRegistry puts every name into a one-way blender called keccak256. Out pops a neat, fixed-size 32-byte fingerprint (like 0x8a4f...c912). Same name ALWAYS makes the same fingerprint!',
  },
];

let lockY = 144;
for (const l of locks) {
  drawRoundedBox(48, lockY, 516, l.h, C.white, C.border, 10);
  drawRoundedBox(62, lockY + 14, 488, 28, l.bg, null, 6);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(l.color).text(l.title, 72, lockY + 22);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(l.color).text(l.tag, 385, lockY + 23, {
    width: 155,
    align: 'right',
  });
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(C.slate)
    .text(l.body, 64, lockY + 52, { width: 484, lineGap: 3.5 });
  lockY += l.h + 14;
}

drawPageFooter(4, 5);

// ============================================================================
// PAGE 5: THE 5-STEP ADVENTURE & HOW TO PLAY
// ============================================================================
doc.addPage();
drawHeaderBanner(
  'Chapter 5 · Action Time!',
  'The 5-Step Domino Adventure (Start to Finish)',
  'Watch what happens when you click "Run Cascade" in the app!'
);

const steps = [
  {
    n: 'Phase 1',
    title: 'Piggy Banks Get Filled (Commitment Setup)',
    text: 'Project B locks 0.50 ETH watching Library A for CRITICAL_RELEASE. Project C locks 0.20 ETH watching Project B\'s promise (#1) for COMMITMENT_SETTLED.',
    color: C.sky,
  },
  {
    n: 'Phase 2',
    title: 'Library A Shouts "Security Fix!" (Event Detection)',
    text: 'Library A ships v2.0.0-security. The Event Adapter checks the HMAC wax seal and signs an EIP-712 ReleaseAttestation.',
    color: C.indigo,
  },
  {
    n: 'Phase 3',
    title: 'The Bounty Glows Amber (Bounty Activation)',
    text: 'CommitmentEngine checks the Postman\'s signature with ECDSA.recover and flips Project B to TRIGGERED. The map arrow lights up AMBER!',
    color: C.amber,
  },
  {
    n: 'Phase 4',
    title: 'A Helper Fixes Project B (Migration & PR Approval)',
    text: 'A coder sends Pull Request #142 updating Project B to the safe wheels. Project B\'s authorized boss approves & merges it, creating a PRApprovalAttestation.',
    color: C.amber,
  },
  {
    n: 'Phase 5',
    title: 'Payday & Automatic Domino Tip! (Settlement & Relayer)',
    text: 'EscrowVault sends 0.50 ETH to the coder and shouts ConsequenceExecuted! Immediately, the Domino Pusher calls reactToUpstreamConsequence(), waking up Project C\'s 0.20 ETH rule automatically!',
    color: C.emerald,
  },
];

let sy = 144;
for (const s of steps) {
  drawRoundedBox(48, sy, 516, 70, C.lightBg, C.border, 8);
  drawRoundedBox(60, sy + 13, 66, 22, s.color, null, 5);
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.white).text(s.n, 60, sy + 19, {
    width: 66,
    align: 'center',
  });
  doc.font('Helvetica-Bold').fontSize(11).fillColor(C.navy).text(s.title, 138, sy + 13);
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(C.slate)
    .text(s.text, 138, sy + 30, { width: 414, lineGap: 2.5 });
  sy += 78;
}

// Mini guide to the tabs in the app
drawRoundedBox(48, 542, 516, 178, C.navy, null, 12);
doc
  .font('Helvetica-Bold')
  .fontSize(13)
  .fillColor('#38BDF8')
  .text('Your Treasure Map to the App Tabs', 66, 558);

const tabs = [
  ['Ecosystem Graph', 'See the glowing domino map, click Phases 1-5, or hit "Run Cascade" to watch all 5 steps!'],
  ['Rule Builder', 'Create your own WHEN / IF / THEN promises, add new arrows, or cancel pending rules.'],
  ['Inspector', 'Peek inside the Postman\'s wax seals, test a fake pirate signature, and view EIP-712 proofs.'],
  ['Solidity', 'Read, copy, or download the real Solidity ^0.8.20 smart contract code for Ethereum!'],
];

let ty = 584;
for (const [tName, tDesc] of tabs) {
  doc.font('Helvetica-Bold').fontSize(10).fillColor(C.white).text(`• ${tName}:`, 66, ty, {
    width: 112,
  });
  doc.font('Helvetica').fontSize(9.8).fillColor('#CBD5E1').text(tDesc, 178, ty, {
    width: 370,
    lineGap: 2,
  });
  ty += 31;
}

drawPageFooter(5, 5);

doc.end();

stream.on('finish', () => {
  console.log('Generated PDF successfully:', outPublic);
});
