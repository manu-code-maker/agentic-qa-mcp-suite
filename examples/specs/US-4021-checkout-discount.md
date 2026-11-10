# US-4021: Checkout Cart with Promotional Coupon

**URL:** /checkout
**Priority:** High (Critical Revenue Flow)

As a registered online shopper,
I want to apply a valid promotional discount code during checkout,
so that I can reduce the total purchase price before final payment authorization.

---

### Scenario 1: Apply valid 15% discount coupon successfully
- **Given** user has items in the cart with subtotal greater than 50.00 EUR
- **And** user is on the checkout page
- **When** user enters "SUMMER15" into the coupon input field
- **And** clicks on the "Aplicar Cupón" button
- **Then** a 15% discount is subtracted from the subtotal
- **And** the updated final total is displayed with a green confirmation badge

### Scenario 2: Error displayed when entering expired or non-existent coupon
- **Given** user is on the checkout summary screen
- **When** user enters "EXPIRED99" into the coupon input field
- **And** clicks on the "Aplicar Cupón" button
- **Then** an alert error message "El código promocional no es válido o ha expirado" is displayed
- **And** the order total remains unchanged
- **And** the checkout button remains enabled

### Scenario 3: Boundary - Cart subtotal equals minimum required threshold
- **Given** user cart subtotal is exactly 50.00 EUR
- **When** user applies coupon "SUMMER15"
- **Then** the discount is accepted and applied correctly

