import { MercadoPagoConfig, Payment } from "mercadopago";

const useSandbox = String(process.env.USE_SANDBOX).toUpperCase() === 'TRUE';

const client = new MercadoPagoConfig({
  accessToken: useSandbox
    ? process.env.MERCADO_PAGO_SANDBOX_TOKEN
    : process.env.MERCADO_PAGO_ACCESS_TOKEN,
});

export const paymentApi = new Payment(client);

/** Marca que identifica pagamentos criados por esta loja */
export const STORE_ID = 'eimine';
