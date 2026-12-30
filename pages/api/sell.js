import { paymentApi, STORE_ID } from "@/lib/mercadopago";
import { findCoupon, validateOrder } from "@/lib/order";

const SITE_URL = process.env.SITE_URL || 'https://eiminestore.vercel.app';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Método não permitido' });
  }

  const order = validateOrder(req.body || {});
  if (order.error) return res.status(400).json({ message: order.error });
  const { product, player, quantity } = order;

  let coupon = null;
  if (req.body.coupon) {
    coupon = findCoupon(req.body.coupon);
    if (!coupon) return res.status(400).json({ message: 'Cupom inválido ou expirado' });
  }

  const amount = Number((product.price * quantity * (1 - (coupon?.discount || 0))).toFixed(2));

  try {
    const payment = await paymentApi.create({
      body: {
        transaction_amount: amount,
        description: `[Ei Mine] Produto: ${product.name} (${product.id}) x${quantity} | Jogador: ${player}`,
        payment_method_id: 'pix',
        notification_url: `${SITE_URL}/api/webhook`,
        // É daqui que a entrega lê o que foi comprado
        metadata: {
          store: STORE_ID,
          product: product.id,
          player,
          quantity,
          coupon: coupon?.code || '',
        },
        payer: {
          email: `${player}+${Date.now()}@smpraiz.com`,
          first_name: player,
          identification: {
            type: 'CPF',
            number: '19100000000'
          }
        }
      }
    });

    const { qr_code_base64, qr_code } = payment.point_of_interaction.transaction_data;

    return res.status(200).json({
      paymentId: String(payment.id),
      qrCodeBase64: qr_code_base64,
      pixCode: qr_code,
      amount,
    });
  } catch (error) {
    console.error('Erro ao criar pagamento:', error);
    return res.status(500).json({ message: 'Erro ao criar pagamento. Tente novamente.' });
  }
}
