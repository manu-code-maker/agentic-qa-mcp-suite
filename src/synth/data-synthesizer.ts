/**
 * Synthetic Data Synthesizer
 * Generates realistic, schema-valid synthetic data for end-to-end and API testing.
 * Prevents account depletion and dirty database states in CI/CD.
 */

export interface SyntheticCustomer {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  taxId: string;
  address: {
    street: string;
    city: string;
    postalCode: string;
    province: string;
    country: string;
  };
  preferredPaymentMethod: 'credit_card' | 'bank_transfer' | 'bizum';
}

export interface SyntheticCartItem {
  sku: string;
  title: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface SyntheticCheckoutBasket {
  orderId: string;
  customer: SyntheticCustomer;
  items: SyntheticCartItem[];
  subtotal: number;
  discountCode?: string;
  discountAmount: number;
  finalTotal: number;
  timestamp: string;
}

export interface SynthesisOptions {
  locale?: string;
  seed?: number;
}

export class DataSynthesizer {
  private static spanishFirstNames = ['Manuel', 'Alejandro', 'Lucía', 'Sofía', 'Carlos', 'Elena', 'Javier', 'Carmen', 'David', 'Laura'];
  private static spanishLastNames = ['García', 'Morales', 'Calderón', 'Fernández', 'Rodríguez', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez'];
  private static spanishStreets = ['Calle Gran Vía', 'Paseo de la Castellana', 'Calle de Alcalá', 'Avenida de América', 'Calle Mayor', 'Paseo del Prado'];
  private static spanishProvinces = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Zaragoza', 'Bilbao'];

  /**
   * Generates a fully populated, realistic customer profile.
   */
  public static generateCustomer(options: SynthesisOptions = {}): SyntheticCustomer {
    const seed = options.seed || Math.floor(Math.random() * 1000000);
    const firstName = this.pickRandom(this.spanishFirstNames);
    const lastName = `${this.pickRandom(this.spanishLastNames)} ${this.pickRandom(this.spanishLastNames)}`;
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    
    // Clean normalized email without invalid characters
    const cleanFirstName = firstName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const cleanLastName = lastName.split(' ')[0].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const email = `qa.test.${cleanFirstName}.${cleanLastName}${randomSuffix}@example-qa.com`;

    const postalCode = `280${Math.floor(10 + Math.random() * 89)}`;

    return {
      id: `CUST-${seed}`,
      fullName: `${firstName} ${lastName}`,
      firstName,
      lastName,
      email,
      phoneNumber: `+34 6${Math.floor(10000000 + Math.random() * 89999999)}`,
      taxId: this.generateNif(),
      address: {
        street: `${this.pickRandom(this.spanishStreets)}, ${Math.floor(1 + Math.random() * 120)}`,
        city: 'Madrid',
        postalCode,
        province: 'Madrid',
        country: 'España'
      },
      preferredPaymentMethod: Math.random() > 0.5 ? 'credit_card' : 'bizum'
    };
  }

  /**
   * Generates an e-commerce checkout basket with calculated totals.
   */
  public static generateBasket(customer?: SyntheticCustomer, discountCoupon?: string): SyntheticCheckoutBasket {
    const cust = customer || this.generateCustomer();
    const itemsCount = Math.floor(1 + Math.random() * 3);
    const items: SyntheticCartItem[] = [];

    const productNames = [
      'Monitor Profesional 27" 4K',
      'Teclado Mecánico Ergonómico',
      'Ratón Óptico Inalámbrico',
      'Auriculares con Cancelación de Ruido',
      'Soporte de Aluminio para Portátil'
    ];

    let subtotal = 0;

    for (let i = 0; i < itemsCount; i++) {
      const unitPrice = parseFloat((25 + Math.random() * 120).toFixed(2));
      const quantity = Math.floor(1 + Math.random() * 2);
      const totalPrice = parseFloat((unitPrice * quantity).toFixed(2));
      subtotal += totalPrice;

      items.push({
        sku: `SKU-${1000 + i}-${Math.floor(Math.random() * 99)}`,
        title: productNames[i % productNames.length],
        quantity,
        unitPrice,
        totalPrice
      });
    }

    subtotal = parseFloat(subtotal.toFixed(2));
    let discountAmount = 0;

    if (discountCoupon) {
      discountAmount = parseFloat((subtotal * 0.15).toFixed(2)); // 15% discount
    }

    const finalTotal = parseFloat(Math.max(0, subtotal - discountAmount).toFixed(2));

    return {
      orderId: `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
      customer: cust,
      items,
      subtotal,
      discountCode: discountCoupon,
      discountAmount,
      finalTotal,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Spanish NIF: 8 digits plus the control letter defined by the official mod-23 algorithm,
   * so backends that validate the NIF accept the synthetic customer.
   */
  public static generateNif(): string {
    const number = Math.floor(10000000 + Math.random() * 90000000);
    return `${number}${this.nifLetter(number)}`;
  }

  public static nifLetter(number: number): string {
    return 'TRWAGMYFPDXBNJZSQVHLCKE'[number % 23];
  }

  private static pickRandom<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)];
  }
}

