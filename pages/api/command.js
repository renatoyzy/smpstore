// Rota desativada por segurança: qualquer pessoa podia usá-la para mandar comandos
// ao servidor. A entrega agora é feita em lib/deliver.js. Este arquivo pode ser apagado.
export default function handler(req, res) {
  res.status(410).end();
}
