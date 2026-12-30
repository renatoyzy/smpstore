import styles from "@/components/Product.module.css";
import Popup from 'reactjs-popup';
import Link from "next/link";
import { useEffect, useRef, useState } from 'react';

/**
 * Traduz o status do pagamento
 * @param {String} status - Status do pagamento 
 * @returns {String} Status traduzido
 */
function translateStatus(status) {
    const map = {
        approved: 'Aprovado',
        pending: 'Pendente',
        rejected: 'Rejeitado',
        cancelled: 'Cancelado',
    };
    return map[status] || status;
}

/**
 * Função para renderizar campos dinâmicos
 * @param {{}} field - Objeto do field dos produtos
 * @param {String} productName - Nome do produto
 * @returns {JSX.Element} Campo renderizado
 */
function renderField(field, productName) {
    const fieldId = `${productName}-${field.name}`;

    if (field.type === "select") {
        return (
            <select
                key={field.name}
                name={field.name}
                id={fieldId}
                required={field.required || false}
                defaultValue=""
            >
                <option value="" disabled>{field.placeholder}</option>
                {field.options?.map(option => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        );
    } else {
        if(field.name == 'quantity') return;
        return (
            <input
                key={field.name}
                type={field.type}
                name={field.name}
                placeholder={field.placeholder}
                id={fieldId}
                required={field.required || false}
                min={field.min}
                max={field.max}
                defaultValue={field.defaultValue || ''}
            />
        );
    }
}

/**
 * Popup de compra do produto
 * @param {Object} properties
 * @param {{}} properties.product 
 * @returns {JSX.Element} Popup de compra do produto
 */
function ProductPopup({ product }) {
    const [currentStep, setCurrentStep] = useState('form');
    const [loading, setLoading] = useState(false);
    const [paymentData, setPaymentData] = useState(null);
    const [paymentStatus, setPaymentStatus] = useState(null);
    const [delivered, setDelivered] = useState(false);
    const [error, setError] = useState(null);
    const pollingRef = useRef(null);

    const [playerName, setPlayerName] = useState('');
    const [coupon, setCoupon] = useState('');
    const [quantity, setQuantity] = useState(product.fields?.find(f => f.name === 'quantity')?.defaultValue || 1);

    const previewPrice = (product.price * (Number(quantity) || 1)).toFixed(2);

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData.entries());

            const response = await fetch('/api/sell', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });

            const result = await response.json();

            if (response.ok) {
                setPaymentData(result);
                setCurrentStep('payment');
                startPaymentPolling(result.paymentId);
            } else {
                setError(result.message || 'Erro ao processar compra');
            }
        } catch (err) {
            setError('Erro de conexão. Tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    // O servidor confirma o pagamento e entrega o VIP; aqui só acompanhamos.
    // Se a pessoa fechar a página, a entrega acontece do mesmo jeito (/api/webhook).
    const stopPaymentPolling = () => {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
    };

    const startPaymentPolling = (paymentId) => {
        stopPaymentPolling();
        const startedAt = Date.now();
        let busy = false;

        const interval = setInterval(async () => {
            if (busy) return;
            if (Date.now() - startedAt > 30 * 60 * 1000) return stopPaymentPolling();

            busy = true;
            try {
                const response = await fetch(`/api/payment-status/${paymentId}`);
                const result = await response.json();
                if (!response.ok || pollingRef.current !== interval) return;

                setPaymentStatus(result.status);
                if (result.status === 'approved') setCurrentStep('success');
                if (result.delivered) setDelivered(true);
                if (result.delivered || ['rejected', 'cancelled'].includes(result.status)) stopPaymentPolling();
            } catch (err) {
                console.warn("Erro ao verificar pagamento", err);
            } finally {
                busy = false;
            }
        }, 5000);

        pollingRef.current = interval;
    };

    useEffect(() => stopPaymentPolling, []);

    const resetPopup = () => {
        stopPaymentPolling();
        setDelivered(false);
        setCurrentStep('form');
        setPaymentData(null);
        setError(null);
        setLoading(false);
        setPaymentStatus(null);
    };

    return (
        <Popup
            trigger={<button className="button"> COMPRAR! </button>}
            modal
            nested
            onClose={resetPopup}
        >
            {close => (
                <div className="modal">
                    <header className="header">
                        <span>
                            <img src={product.icon} alt={`Ícone de ${product.name}`} />
                            {product.name}
                        </span>
                        <span style={{fontFamily: 'Minecraftia', opacity: '75%'}}>
                            R${paymentData?.amount?.toFixed(2) || previewPrice}
                        </span>
                    </header>

                    <main className="content">
                        {currentStep === 'form' && (
                            <>
                                <p>{product.expanded_description}</p>

                                {error && (
                                    <div className="error-message" style={{ color: 'red', fontWeight: 'bold' }}>
                                        {error}
                                    </div>
                                )}

                                <form onSubmit={handleFormSubmit}>
                                    <input type="hidden" name="product" value={product.id} />

                                    <div id={styles.playerInput}>
                                        <img 
                                            src={playerName.startsWith('_') ? 
                                                `https://api.creepernation.net/avatar/${playerName.slice(1)}/bedrock`
                                                : `https://mc-heads.net/avatar/${playerName}`} 
                                            width={160}
                                            height={160}
                                            onError={(e) => e.target.src = 'https://mc-heads.net/avatar/MHF_Steve'}
                                        />
                                        
                                        <input
                                            type="text"
                                            name="player"
                                            placeholder={'Nick do jogador...'}
                                            id={`${product.id}-player`}
                                            required={true}
                                            value={playerName}
                                            onChange={(e) => setPlayerName(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16))}
                                        />
                                    </div>
                                    
                                    {/* Campo de quantidade se existir */}
                                    {product.fields?.filter(field => field.name === 'quantity').map(field => (
                                        <input
                                            key={field.name}
                                            type="number"
                                            name="quantity"
                                            placeholder={field.placeholder}
                                            id={`${product.id}-quantity`}
                                            required={field.required || false}
                                            min={field.min}
                                            max={field.max}
                                            value={quantity}
                                            onChange={e => setQuantity(e.target.value)}
                                        />
                                    ))}

                                    {/* Outros campos */}
                                    {product.fields?.map(field => renderField(field, product.id))}
                                    
                                    {/* Campo de cupom de desconto */}
                                    <input
                                        type="text"
                                        name="coupon"
                                        id="coupon"
                                        placeholder="Cupom de desconto? (ex: SMP10)"
                                        value={coupon}
                                        onChange={e => setCoupon(e.target.value.toUpperCase().replace(/[^A-Z0-9]+/g, ''))}
                                    />
                                    {coupon && (
                                        <span>O desconto aparece no valor do PIX.</span>
                                    )}

                                    <p className={styles.terms}>Ao confirmar a compra do produto você afirma que concorda com nossos <Link href={'/terms'}>Termos de Uso</Link> e <Link href={'/privacy'}>Política de privacidade</Link>.</p>

                                    <div className="actions">
                                        <a onClick={close} disabled={loading}>Cancelar</a>
                                        <button type="submit" disabled={loading}>
                                            {loading ? 'Processando...' : 'Comprar!'}
                                        </button>
                                    </div>
                                </form>
                            </>
                        )}

                        {currentStep === 'payment' && paymentData && (
                            <div className={styles.paymentStep}>
                                <p>Escaneie o QR Code abaixo para efetuar o pagamento:</p>

                                <img
                                    src={`data:image/png;base64,${paymentData.qrCodeBase64}`}
                                    alt="QR Code PIX"
                                    style={{ maxWidth: '300px' }}
                                />
                                <div className={styles.paymentInfo}>
                                    <p>{translateStatus(paymentStatus)}</p>
                                </div>

                                <div className="actions">
                                    <div className={styles.pixCopyPaste}>
                                        <p>Ou copie o código PIX:</p>
                                        <div id={styles.pixCodeContainer}>
                                            <input
                                                type="text"
                                                value={paymentData.pixCode}
                                                name="pixCode"
                                                id="pixCode"
                                                readOnly
                                                onClick={(e) => e.target.select()}
                                            />
                                            <button
                                                onClick={() => navigator.clipboard.writeText(paymentData.pixCode)}
                                            >
                                                Copiar
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {currentStep === 'success' && (
                            <div className={styles.successStep}>
                                <h3>🎉 Pagamento Confirmado!</h3>
                                <p>{delivered ? 'Sua compra foi enviada para o servidor!' : 'Estamos ativando sua compra no servidor...'}</p>
                                <p>{delivered ? 'Se você ainda não entrou no servidor, ela ativa quando você entrar.' : 'Pode fechar esta página: a ativação continua sozinha.'}</p>

                                <div className="actions">
                                    <button onClick={close}>Fechar</button>
                                </div>
                            </div>
                        )}
                    </main>
                </div>
            )}
        </Popup>
    );
}

/**
 * Componente de produto
 * @param {Object} properties - Propriedades do componente
 * @param {{}} properties.product - Produto a ser exibido
 * @returns {JSX.Element} Componente de produto
 */
export default function Product({ product }) {
    return (
        <div className={styles.product}>
            <header>
                <h3>{product.name} <span>R${product.price}</span></h3>
                <img src={product.icon} alt={`Ícone de ${product.name}`} />

                <main>
                    <p>{product.description}</p>
                </main>
            </header>

            <footer>
                <ProductPopup product={product} />
            </footer>
        </div>
    );
}