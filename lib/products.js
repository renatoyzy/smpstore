/**
 * Produtos disponíveis na loja.
 * O preço usado na cobrança é sempre o daqui, nunca o que vem do navegador.
 */
export const PRODUCTS = {
    'Produtos': [
        {
            name: 'VIP',
            id: 'vip1',
            price: 19.99,
            description: 'Burle o limite de jogadores online, entre na whitelist e tenha um nome colorido! Por um mês.',
            expanded_description: 'Burle o limite de jogadores online, entre na whitelist e tenha um nome colorido! O VIP dura por 30 dias após a compra.',
            icon: 'https://minecraft.wiki/images/Apple_JE3_BE3.png?3853a',
            fields: [
                {
                    name: 'quantity',
                    type: 'number',
                    placeholder: 'Meses (1-12)',
                    required: true,
                    min: 1,
                    max: 12,
                    value: 1,
                },
            ],
        }
    ]
}

/**
 * Busca um produto pelo id
 * @param {String} productId
 */
export function findProduct(productId) {
    return Object.values(PRODUCTS).flat().find(p => p.id === productId) || null;
}
