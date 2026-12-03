import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const doctorRouter = Router();
doctorRouter.use(authenticate);

const DISCLOSURE =
  '\n\n—\n*This is automated guidance from the Harikrishna Group poultry care assistant, not a substitute for a qualified veterinarian. For severe or rapidly worsening symptoms, contact a local vet immediately.*';

interface Rule {
  keywords: string[];
  reply: string;
}

const RULES: Rule[] = [
  {
    keywords: ['vaccin', 'immun', 'newcastle', 'gumboro', 'fowl pox', 'booster'],
    reply:
      'Vaccination schedule (general guidance for layers):\n' +
      '• Day 1: Marek\'s (hatchery)\n' +
      '• Week 1–2: Newcastle + IB (spray/drinking water)\n' +
      '• Week 3–4: Gumboro (IBD)\n' +
      '• Week 6–8: Newcastle booster + Fowl Pox\n' +
      '• Week 10–12: La Sota booster before laying\n' +
      'Always use clean water, no chlorine, and vaccinate healthy birds only. Confirm exact timing with your local vet.',
  },
  {
    keywords: ['egg', 'laying', 'drop', 'production', 'shell', 'thin'],
    reply:
      'A drop in egg production or thin shells is often linked to:\n' +
      '• Calcium deficiency → add oyster shell grit / layer mash with 3.5–4% calcium\n' +
      '• Heat stress → ensure shade, cool water, and ventilation\n' +
      '• Water shortage → layers need constant clean water\n' +
      '• Illness (Newcastle, IB, mites) → check for other symptoms\n' +
      'Review feed, water, and lighting (14–16 hrs) first, then rule out disease.',
  },
  {
    keywords: ['feed', 'nutrition', 'layer mash', 'broiler', 'chick', 'crumble', 'protein'],
    reply:
      'Feeding guide:\n' +
      '• Chicks (0–8 wk): chick crumble, 18–20% protein\n' +
      '• Growers (8–18 wk): grower mash, 16–17% protein\n' +
      '• Layers: layer mash, 16–18% protein + calcium\n' +
      '• Broilers: starter → finisher, high protein for fast growth\n' +
      'Provide clean water at all times and avoid mouldy feed. Our Coop Kit Builder can bundle the right feed for you.',
  },
  {
    keywords: ['sick', 'disease', 'diarrhea', 'droppings', 'cough', 'sneeze', 'swollen', 'purple', 'death', 'dying'],
    reply:
      'Signs of illness need prompt attention. Isolate sick birds immediately to protect the flock. Common causes: Newcastle, IB, fowl cholera, coccidiosis, or mites.\n' +
      'Steps: 1) Isolate & keep warm, 2) Ensure water + electrolytes, 3) Note symptoms (droppings, breathing, swelling), 4) Contact a vet for diagnosis before using antibiotics.\n' +
      'Do not self-prescribe antibiotics — dosage and withdrawal periods matter.',
  },
  {
    keywords: ['deworm', 'worm', 'parasite', 'mite', 'lice', 'tick'],
    reply:
      'For internal worms: deworm every 6–8 weeks with a vet-approved dewormer; observe the withdrawal period before eating eggs.\n' +
      'For external mites/lice: dust with approved powder, clean and disinfect the coop, and repeat in 7–10 days to break the cycle.',
  },
  {
    keywords: ['free range', 'backyard', 'coop', 'housing', 'space', 'ventilation'],
    reply:
      'Housing tips: allow 1.5–2 sq ft per bird inside the coop, good ventilation without drafts, dry bedding, and predator-proof fencing. Free-range birds benefit from shaded outdoor space and dust-bathing areas.',
  },
  {
    keywords: ['hello', 'hi ', 'hey', 'namaste', 'good morning', 'good evening'],
    reply:
      'Hello! I\'m the Harikrishna Group poultry care assistant. Tell me about your birds — for example: vaccination schedule, egg drop, feed/nutrition, disease symptoms, deworming, or housing. How can I help?',
  },
];

const DEFAULT_REPLY =
  'I can help with vaccination schedules, feeding & nutrition, egg production, common disease symptoms, deworming, and housing. Could you share a bit more detail — bird type (layer/broiler/chick), age, and the main problem?';

function doctorReply(message: string): string {
  const text = ` ${message.toLowerCase()} `;
  for (const rule of RULES) {
    if (rule.keywords.some((k) => text.includes(k))) {
      return rule.reply + DISCLOSURE;
    }
  }
  return DEFAULT_REPLY + DISCLOSURE;
}

// List the user's chat sessions (most recent first, with last message preview)
doctorRouter.get(
  '/sessions',
  asyncHandler(async (req, res) => {
    const sessions = await prisma.doctorSession.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    res.json({
      success: true,
      data: sessions.map((s) => ({
        id: s.id,
        subject: s.subject,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        lastMessage: s.messages[0]?.content ?? null,
      })),
    });
  }),
);

// Create a new session
doctorRouter.post(
  '/sessions',
  validateBody(z.object({ subject: z.string().max(120).optional() })),
  asyncHandler(async (req, res) => {
    const session = await prisma.doctorSession.create({
      data: { userId: req.user!.id, subject: req.body.subject ?? null },
    });
    res.status(201).json({ success: true, data: session });
  }),
);

// Get messages in a session
doctorRouter.get(
  '/sessions/:id/messages',
  asyncHandler(async (req, res) => {
    const session = await prisma.doctorSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!session) throw ApiError.notFound('Chat not found');
    res.json({ success: true, data: session.messages });
  }),
);

// Send a message and get an automated doctor reply
doctorRouter.post(
  '/sessions/:id/messages',
  validateBody(z.object({ content: z.string().min(1).max(2000) })),
  asyncHandler(async (req, res) => {
    const session = await prisma.doctorSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (!session) throw ApiError.notFound('Chat not found');

    const content: string = req.body.content.trim();
    if (!content) throw ApiError.badRequest('Message is required');

    const reply = doctorReply(content);

    const [userMsg, doctorMsg] = await prisma.$transaction([
      prisma.doctorMessage.create({
        data: { sessionId: session.id, sender: 'USER', content },
      }),
      prisma.doctorMessage.create({
        data: { sessionId: session.id, sender: 'DOCTOR', content: reply },
      }),
      prisma.doctorSession.update({
        where: { id: session.id },
        data: { updatedAt: new Date(), subject: session.subject ?? content.slice(0, 60) },
      }),
    ]);

    res.status(201).json({ success: true, data: { userMessage: userMsg, doctorMessage: doctorMsg } });
  }),
);