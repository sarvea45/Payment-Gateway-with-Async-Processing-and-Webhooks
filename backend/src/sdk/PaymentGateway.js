class PaymentGateway {
    constructor(options) {
        this.options = options;
        
        // 1. Validate required options
        if (!this.options.key || !this.options.orderId) {
            console.error("PaymentGateway: Missing required fields (key, orderId)");
            return;
        }
        
        this.messageHandler = this.handleMessage.bind(this);
    }

    open() {
        // 1. Create the Container
        const modalContainer = document.createElement('div');
        modalContainer.id = 'payment-gateway-modal';
        modalContainer.setAttribute('data-test-id', 'payment-modal');

        // 2. Create the internal HTML structure strictly matching requirements
        // Uses inline styles to ensure it looks right without external CSS
        modalContainer.innerHTML = `
            <div class="modal-overlay" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;justify-content:center;align-items:center;z-index:9999;">
                <div class="modal-content" style="background:white;padding:0;border-radius:8px;width:400px;height:520px;position:relative;box-shadow:0 4px 12px rgba(0,0,0,0.15);display:flex;flex-direction:column;">
                    
                    <button class="close-button" data-test-id="close-modal-button" style="position:absolute;top:10px;right:10px;border:none;background:none;font-size:24px;cursor:pointer;z-index:10001;">&times;</button>
                    
                    <iframe 
                        data-test-id="payment-iframe" 
                        src="http://localhost:3001/checkout.html?order_id=${this.options.orderId}&embedded=true" 
                        style="width:100%;height:100%;border:none;border-radius:8px;"
                    ></iframe>
                </div>
            </div>
        `;
        
        document.body.appendChild(modalContainer);

        // 3. Attach Event Listeners
        const closeBtn = modalContainer.querySelector('.close-button');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.close());
        }

        window.addEventListener('message', this.messageHandler);
    }

    close() {
        // 1. Remove modal from DOM
        const modal = document.getElementById('payment-gateway-modal');
        if (modal) {
            modal.remove();
        }
        
        // 2. Clean up listener
        window.removeEventListener('message', this.messageHandler);

        // 3. Call onClose callback if provided
        if (this.options.onClose) {
            this.options.onClose();
        }
    }

    handleMessage(event) {
        // In production, you should check event.origin here!
        // if (event.origin !== "http://localhost:3001") return;

        if (event.data.type === 'payment_success') {
            if (this.options.onSuccess) {
                this.options.onSuccess(event.data.data);
            }
            this.close();
        } else if (event.data.type === 'payment_failed') {
            if (this.options.onFailure) {
                this.options.onFailure(event.data.data);
            }
            // We usually don't close on failure to let them retry
        } else if (event.data.type === 'close_modal') {
            this.close();
        }
    }
}

// Expose globally
window.PaymentGateway = PaymentGateway;