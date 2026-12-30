import { findProduct } from "@/lib/products";

const PLAYER_REGEX = /^[A-Za-z0-9_]{2,16}$/;

/**
 * Valida os dados de um pedido. Usado ao criar o PIX e de novo antes da entrega.
 * @returns {{ error: String } | { product: {}, player: String, quantity: Number }}
 */
export function validateOrder({ product: productId, player, quantity }) {
    const product = typeof productId === 'string' ? findProduct(productId) : null;
    if (!product) return { error: 'Produto inválido' };

    if (typeof player !== 'string' || !PLAYER_REGEX.test(player))
        return { error: 'Nick inválido' };

    const field = product.fields?.find(f => f.name === 'quantity');
    const min = field?.min ?? 1;
    const max = field?.max ?? 1;
    const qty = quantity === undefined || quantity === '' ? 1 : Number(quantity);
    if (!Number.isInteger(qty) || qty < min || qty > max)
        return { error: `Quantidade inválida (de ${min} a ${max})` };

    return { product, player, quantity: qty };
}

/**
 * Cupons ficam na variável de ambiente LOJA_CUPONS, fora do código do site.
 * Exemplo: LOJA_CUPONS={"NATAL10":0.10}  (0.10 = 10% de desconto)
 * @returns {{ code: String, discount: Number } | null}
 */
export function findCoupon(input) {
    if (typeof input !== 'string') return null;
    const code = input.trim().toUpperCase();

    let coupons = {};
    try {
        coupons = JSON.parse(process.env.LOJA_CUPONS || '{}');
    } catch {
        console.error('LOJA_CUPONS não é um JSON válido');
    }

    if (!code || !Object.hasOwn(coupons, code)) return null;
    const discount = Number(coupons[code]);
    return discount > 0 && discount < 1 ? { code, discount } : null;
}
