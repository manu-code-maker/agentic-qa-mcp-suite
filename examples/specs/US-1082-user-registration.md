# US-1082: Customer Account Registration and Onboarding

**URL:** /auth/register
**Priority:** Medium (Conversion Funnel)

As a new visitor to the platform,
I want to create a customer account with my email, password, and tax identifier,
so that I can access personalized loyalty discounts and order history.

---

### Scenario 1: Successful customer registration with valid credentials
- **Given** visitor is on the registration portal
- **When** visitor enters a unique email address and strong password
- **And** enters valid Spanish tax ID and contact details
- **And** clicks on "Registrar Cuenta"
- **Then** customer record is created
- **And** a welcome verification notification is displayed

### Scenario 2: Rejection of duplicate or already registered email address
- **Given** an account already exists with email "existing.user@example.com"
- **When** visitor attempts registration with "existing.user@example.com"
- **Then** registration is blocked with error "El correo electrónico ya está registrado"
- **And** the form inputs remain populated

