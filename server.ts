import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { decodeIndianRegNumber } from './src/lib/rtoData.ts';
import { RAJWAT_FLEET_PROFILES, type CompleteVehicleProfile } from './src/lib/vehicleRegistry.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '200kb' }));

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Ephemeral in-memory HMAC key for test-mode order signing when Razorpay secrets are unset
const testSigningKey = crypto.randomBytes(32).toString('hex');

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
const isLiveGateway = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);

// Safe payment configuration endpoint (never exposes secrets)
app.get('/api/payments/config', (_req, res) => {
  res.json({
    mode: isLiveGateway ? 'live' : 'test',
    keyId: isLiveGateway ? RAZORPAY_KEY_ID : null,
    currency: 'INR',
    tokenAmount: 11000,
    handlingFee: 2500,
  });
});

// Create a server-verified payment order (Razorpay Orders API when configured, or signed test order)
app.post('/api/payments/create-order', async (req, res) => {
  try {
    const { amount, carId, paymentType } = req.body ?? {};
    const parsedAmount = Number(amount);

    if (typeof carId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(carId)) {
      res.status(400).json({ error: 'Invalid car reference.' });
      return;
    }
    if (paymentType !== 'token' && paymentType !== 'full') {
      res.status(400).json({ error: 'Invalid payment type.' });
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 600000000) {
      res.status(400).json({ error: 'Invalid payment amount.' });
      return;
    }

    const amountPaise = Math.round(parsedAmount * 100);
    const receipt = `RJW-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    if (isLiveGateway) {
      const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: { carId, paymentType, platform: 'Rajwat' },
        }),
      });

      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        console.error('Razorpay order creation failed:', rzpRes.status, errText);
        res.status(502).json({ error: 'Unable to reach payment gateway.' });
        return;
      }

      const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      res.json({
        mode: 'live',
        orderId: order.id,
        amount: parsedAmount,
        amountPaise: order.amount,
        currency: order.currency,
        receipt,
        keyId: RAZORPAY_KEY_ID,
      });
      return;
    }

    // Verified sandbox/test-mode order
    const orderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
    const signature = crypto
      .createHmac('sha256', testSigningKey)
      .update(`${orderId}|${amountPaise}|${carId}`)
      .digest('hex');

    res.json({
      mode: 'test',
      orderId,
      amount: parsedAmount,
      amountPaise,
      currency: 'INR',
      receipt,
      testSignature: signature,
    });
  } catch (err) {
    console.error('create-order error:', err);
    res.status(500).json({ error: 'Failed to initialize payment order.' });
  }
});

// Verify payment completion signature
app.post('/api/payments/verify', (req, res) => {
  try {
    const { mode, orderId, paymentId, signature, amount, carId } = req.body ?? {};
    if (typeof orderId !== 'string' || typeof carId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(carId)) {
      res.status(400).json({ error: 'Invalid verification payload.' });
      return;
    }

    if (isLiveGateway && mode === 'live') {
      if (typeof paymentId !== 'string' || typeof signature !== 'string') {
        res.status(400).json({ error: 'Missing gateway signature details.' });
        return;
      }
      const expected = crypto
        .createHmac('sha256', RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      const expectedBuf = Buffer.from(expected, 'utf8');
      const actualBuf = Buffer.from(signature, 'utf8');
      if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        res.status(400).json({ error: 'Payment signature mismatch.' });
        return;
      }
      res.json({ verified: true, mode: 'live', gatewayOrderId: orderId, gatewayPaymentId: paymentId });
      return;
    }

    // Test-mode HMAC verification
    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0 || typeof signature !== 'string') {
      res.status(400).json({ error: 'Invalid test verification details.' });
      return;
    }
    const expected = crypto
      .createHmac('sha256', testSigningKey)
      .update(`${orderId}|${amountPaise}|${carId}`)
      .digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      res.status(400).json({ error: 'Order verification failed.' });
      return;
    }

    const generatedPaymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    res.json({
      verified: true,
      mode: 'test',
      gatewayOrderId: orderId,
      gatewayPaymentId: generatedPaymentId,
    });
  } catch (err) {
    console.error('verify error:', err);
    res.status(500).json({ error: 'Payment verification failed.' });
  }
});

// Decode Indian RTO registration number details + Live RC API (when configured) + Rajwat fleet match
app.post('/api/vehicles/lookup', async (req, res) => {
  const { regNumber } = req.body ?? {};
  if (typeof regNumber !== 'string' || regNumber.trim().length < 4 || regNumber.trim().length > 20) {
    res.status(400).json({ error: 'Please enter a valid registration number (e.g. UP16DL2997).' });
    return;
  }

  const decoded = decodeIndianRegNumber(regNumber);
  const rcApiUrl = process.env.RC_API_URL?.trim() || '';
  const rcApiKey = process.env.RC_API_KEY?.trim() || '';
  const rcApiHeader = process.env.RC_API_HEADER?.trim() || 'Authorization';
  const liveRcConfigured = Boolean(rcApiUrl && rcApiKey && rcApiUrl.startsWith('https://'));

  // Helper to safely extract strings from heterogeneous Indian RC API providers
  const pickStr = (obj: Record<string, unknown>, keys: string[]): string => {
    for (const k of keys) {
      const val = obj[k];
      if (typeof val === 'string' && val.trim()) return val.trim().slice(0, 120);
      if (typeof val === 'number' && Number.isFinite(val)) return String(val);
    }
    return '';
  };

  const maskTail = (raw: string): string => {
    if (!raw) return 'Not available';
    if (raw.length <= 6) return raw;
    return `${raw.slice(0, 4)}•••••${raw.slice(-4)}`;
  };

  // 1. Live Indian Vahan / RC API lookup (strictly from server env RC_API_URL)
  if (liveRcConfigured && decoded.valid) {
    try {
      const targetUrl = rcApiUrl.includes('{reg}')
        ? rcApiUrl.replace('{reg}', encodeURIComponent(decoded.normalizedReg))
        : `${rcApiUrl}${rcApiUrl.includes('?') ? '&' : '?'}reg_no=${encodeURIComponent(decoded.normalizedReg)}`;
      const parsedUrl = new URL(targetUrl);
      if (parsedUrl.protocol === 'https:') {
        const headerValue = rcApiHeader.toLowerCase() === 'authorization' && !rcApiKey.toLowerCase().startsWith('bearer ')
          ? `Bearer ${rcApiKey}`
          : rcApiKey;

        const rcRes = await fetch(parsedUrl.toString(), {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            [rcApiHeader]: headerValue,
          },
          signal: AbortSignal.timeout(8000),
        });

        if (rcRes.ok) {
          const json = (await rcRes.json()) as Record<string, unknown>;
          const inner = (json.data ?? json.result ?? json) as Record<string, unknown>;
          const make = pickStr(inner, ['maker_description', 'make', 'brand', 'manufacturer']);
          const model = pickStr(inner, ['maker_model', 'model', 'vehicle_model']);
          if (make || model) {
            const yrStr = pickStr(inner, ['manufacturing_date_formatted', 'manufacturing_date', 'year', 'reg_year']);
            const yrMatch = yrStr.match(/(20\d{2}|19\d{2})/);
            const profile: CompleteVehicleProfile = {
              source: 'live_rc',
              sourceLabel: 'Live RC Verification API',
              regNumber: decoded.normalizedReg,
              make: make || 'Unknown',
              model: model || 'Unknown',
              variant: pickStr(inner, ['variant', 'model_variant', 'trim']) || 'Standard Variant',
              manufacturingYear: yrMatch ? Number(yrMatch[1]) : null,
              registrationDate: pickStr(inner, ['registration_date', 'reg_date']) || 'Available on RC',
              fuelType: pickStr(inner, ['fuel_type', 'fuel']) || 'Petrol',
              transmission: pickStr(inner, ['transmission', 'gearbox']) || 'Manual',
              bodyType: pickStr(inner, ['body_type', 'vehicle_category']) || 'Passenger Car',
              color: pickStr(inner, ['color', 'vehicle_colour']) || 'Not specified',
              engineSpec: pickStr(inner, ['cubic_capacity', 'engine_capacity']) || 'See RC specs',
              seatingCapacity: Number(pickStr(inner, ['seat_capacity', 'seating_capacity'])) || null,
              kmDriven: null,
              owners: Number(pickStr(inner, ['owner_number', 'owner_count'])) || null,
              rcStatus: pickStr(inner, ['rc_status', 'status']) || 'Active',
              insuranceValidTill: pickStr(inner, ['insurance_upto', 'insurance_expiry']) || 'Check policy',
              fitnessValidTill: pickStr(inner, ['fit_upto', 'fitness_upto']) || 'See RC',
              pucValidTill: pickStr(inner, ['pucc_upto', 'puc_upto']) || 'Check PUC',
              hypothecation: pickStr(inner, ['financer', 'financed_by']) || 'None reported',
              rtoCode: decoded.rtoCode,
              rtoOffice: pickStr(inner, ['registered_at', 'rto_office']) || decoded.rtoOffice,
              city: decoded.city,
              stateName: decoded.stateName,
              chassisMasked: maskTail(pickStr(inner, ['vehicle_chasi_number', 'chassis_number', 'chassis'])),
              engineMasked: maskTail(pickStr(inner, ['vehicle_engine_number', 'engine_number', 'engine'])),
            };
            res.json({ rto: decoded, profile, liveRcConfigured: true });
            return;
          }
        } else {
          console.error('Live RC API returned status:', rcRes.status);
        }
      }
    } catch (err) {
      console.error('Live RC API lookup failed:', err);
    }
  }

  // 2. Rajwat Fleet & Verified Record match
  const fleet = RAJWAT_FLEET_PROFILES[decoded.normalizedReg];
  if (fleet) {
    const profile: CompleteVehicleProfile = {
      source: 'rajwat_record',
      sourceLabel: 'Rajwat Certified Vehicle Record',
      ...fleet,
      rtoCode: decoded.rtoCode,
      rtoOffice: decoded.rtoOffice,
      city: decoded.city,
      stateName: decoded.stateName,
    };
    res.json({ rto: decoded, profile, liveRcConfigured });
    return;
  }

  res.json({ rto: decoded, profile: null, liveRcConfigured });
});

// Server-side tentative Indian used-car market valuation via Gemini Interactions API
app.post('/api/vehicles/valuation', async (req, res) => {
  try {
    if (!ai) {
      res.status(503).json({
        error: 'Valuation service is not configured yet. Please ensure GEMINI_API_KEY is set in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const regNumber = typeof body.regNumber === 'string' ? body.regNumber.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20) : '';
    const makeModel = typeof body.makeModel === 'string' ? body.makeModel.trim().slice(0, 100) : '';
    const year = Math.min(2026, Math.max(2005, Number(body.year) || 2021));
    const fuelType = typeof body.fuelType === 'string' ? body.fuelType.slice(0, 20) : 'Petrol';
    const transmission = typeof body.transmission === 'string' ? body.transmission.slice(0, 20) : 'Manual';
    const kmDriven = Math.min(500000, Math.max(0, Number(body.kmDriven) || 35000));
    const owners = Math.min(6, Math.max(1, Number(body.owners) || 1));
    const condition = typeof body.condition === 'string' ? body.condition.slice(0, 30) : 'Good';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 60) : 'Noida';
    const state = typeof body.state === 'string' ? body.state.trim().slice(0, 60) : 'Delhi NCR';

    if (makeModel.length < 2) {
      res.status(400).json({ error: 'Please enter the car make and model (e.g. Hyundai Creta SX) to calculate tentative market value.' });
      return;
    }

    const rto = decodeIndianRegNumber(regNumber);

    const prompt = [
      `Provide a realistic tentative Indian pre-owned car market valuation in INR (rupees, integers only) for this vehicle:`,
      `- Registration: ${rto.formattedReg || regNumber} (${rto.city}, ${rto.stateName})`,
      `- Make & Model: ${makeModel}`,
      `- Year: ${year}`,
      `- Fuel Type: ${fuelType}`,
      `- Transmission: ${transmission}`,
      `- Kilometers Driven: ${kmDriven} km`,
      `- Owners: ${owners}`,
      `- Condition: ${condition}`,
      `- Current Market Location: ${city}, ${state}`,
      ``,
      `Account for Indian used-car depreciation, NCR 10-year diesel / 15-year petrol NGT rules if applicable (Delhi/Noida/Gurgaon/Faridabad/Ghaziabad), current resale demand, and typical DSA procurement margins (Cars24 / Spinny / dealer buy-in is roughly 8-14% lower than retail certified showroom asking price). Do not invent private owner names or government RC secrets.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an expert Indian used-car pricing analyst working for an automotive DSA desk in Delhi NCR. Return realistic INR integer valuations strictly matching the requested JSON schema. Keep summaries concise, practical, and honest that values are tentative market estimates.',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            tentativeLow: { type: 'integer', description: 'Conservative private/trade-in tentative value in INR' },
            tentativeMid: { type: 'integer', description: 'Expected fair market midpoint value in INR' },
            tentativeHigh: { type: 'integer', description: 'Optimistic peak resale tentative value in INR' },
            dsaBuyOfferLow: { type: 'integer', description: 'Likely instant DSA procurement offer low end in INR' },
            dsaBuyOfferHigh: { type: 'integer', description: 'Likely instant DSA procurement offer high end in INR' },
            retailResaleLow: { type: 'integer', description: 'Certified showroom retail low asking price in INR' },
            retailResaleHigh: { type: 'integer', description: 'Certified showroom retail high asking price in INR' },
            exShowroomApprox: { type: 'integer', description: 'Approximate original ex-showroom price when new in INR' },
            segment: { type: 'string', description: 'Body segment such as Compact SUV, Sedan, Hatchback, Luxury SUV' },
            demandLevel: { type: 'string', enum: ['High', 'Moderate', 'Steady'] },
            marketSummary: { type: 'string', description: 'Concise 2-sentence explanation of valuation and city demand' },
            ngTRuleNote: { type: 'string', description: 'Short note on NCR 10/15-year validity or RC transfer factor' },
            inspectionChecklist: {
              type: 'array',
              items: { type: 'string' },
              description: '4 short model-specific inspection points to verify before finalizing price',
            },
          },
          required: [
            'tentativeLow',
            'tentativeMid',
            'tentativeHigh',
            'dsaBuyOfferLow',
            'dsaBuyOfferHigh',
            'retailResaleLow',
            'retailResaleHigh',
            'exShowroomApprox',
            'segment',
            'demandLevel',
            'marketSummary',
            'ngTRuleNote',
            'inspectionChecklist',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Valuation model returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    res.json({
      rto,
      valuation: parsed,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('vehicle valuation error:', err);
    res.status(500).json({
      error: 'Unable to calculate tentative market valuation right now. Please try again shortly.',
    });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rajwat server running on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
