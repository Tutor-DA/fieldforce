# Enterprise privacy and commercial release
Draft product policy — adapt to local counsel and each customer contract before release.
 
## Purpose
FieldForce DA is exclusively a workplace sales and distribution management product for verified organizations. It processes employee work-location readings, timestamps, accuracy, work-shift duration, assigned customer interactions, sales orders, delivery records, work expense claims and work contact/account details. The company has to inform its employees and document the lawful basis for its use. The app requires visible affirmative work-shift consent and explicit location/notification permissions. It never offers tracking by phone number alone or access to users' personal Google accounts.
 
## Employee controls
- Start Work is voluntary in the app, collection occurs only while a finite shift is active, and an ongoing notification identifies FieldForce DA and offers End Work. End Work stops GPS sampling immediately; recorded work data may sync later. If interrupted, the app explicitly displays the interruption and requires the employee to resume.
- GPS may be inaccurate, unavailable or delayed. Stale positions and estimated stops/distances must not be treated as misconduct, evidence of absence, payroll proof or a sole basis for employment decisions.
- Managers view work data only for authorized team/company scope. Employees can view their own history. Personal sharing and hidden tracking are prohibited. Account credentials and device identity cannot be borrowed or shared.
- No phone call logs, personal contacts, microphone, camera or collecting GPS outside the declared work shift. Google Maps displays work coordinates only in authorized geographic view when configured. Optional SMS provider verifies the work phone after an explicit request; the server keeps provider credentials private.
- Customer tenant should document retention limits, employee access/correction process, data deletion, account revocation and incident reporting. Production requires encrypted server storage, encryption in transit and protected backups, formal access audits, and jurisdiction-specific labor/data protection advice. 
- Production Google Play listing must disclose employee monitoring, appropriate enterprise_management flag, prominent disclosure, actual permission use, Data Safety and current target SDK; no marketing or installation for personal surveillance. 
- Draft product description: "FieldForce DA is an enterprise field-sales and distribution operations app. Authorized employees start and end their own work shifts. During an opted-in shift it collects location, even when the work application is not on screen, to support authorized manager route and visit reporting. A persistent notification is present while sharing is active. It does not track outside work shifts." Final wording must match tested production behavior.
 
## Commercial plans
Seat-based allocations support small and large verified companies. A local operator can provision a tenant, configure active executive seats and a plan label. A company manager can import employee invites, customers and products in CSV and define targets, visits and stock. Billing, taxes, contracts, OTP/SMS fees, mapping configuration and support SLAs require a separate authorized rollout. Do not advertise an untested service or reuse another product's signing identity.

## Version 0.7 privacy functions
- /privacy is a plain-language notice, linked from sign-in and the app. Your lawyer should review it and add your company's contact before release.
- Breaks stop GPS. Exact positions are deleted after the chosen number of days (default 30).
- An administrator can download one employee's records, turn an account off, or erase the personal details. Company sales records stay without the name.
- Signing out others, resets and changes by administrators are written to the activity log, kept for one year.
