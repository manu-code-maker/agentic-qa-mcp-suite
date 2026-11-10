/**
 * Customer and Order Data Factories
 * Dynamic, on-demand Faker test data generator for happy-path testing.
 */

import { DataSynthesizer, SyntheticCustomer, SyntheticCheckoutBasket } from '../../synth/data-synthesizer.js';

export class CustomerFactory {
  /**
   * Generates a realistic validated customer with localized Spanish attributes.
   */
  public static create(overrides: Partial<SyntheticCustomer> = {}): SyntheticCustomer {
    const base = DataSynthesizer.generateCustomer({ locale: 'es_ES' });
    return {
      ...base,
      ...overrides
    };
  }

  /**
   * Generates a batch of distinct test customers.
   */
  public static createBatch(count: number): SyntheticCustomer[] {
    const customers: SyntheticCustomer[] = [];
    for (let i = 0; i < count; i++) {
      customers.push(this.create());
    }
    return customers;
  }
}

export class OrderFactory {
  /**
   * Generates a populated checkout basket with optional discount.
   */
  public static createBasket(couponCode?: string): SyntheticCheckoutBasket {
    return DataSynthesizer.generateBasket(CustomerFactory.create(), couponCode);
  }
}
