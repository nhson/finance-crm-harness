# Finance CRM

The CRM that sales and service staff of a consumer-finance company use to work leads, deals and customer cases, and that outside systems feed through an API.

## People

**Person**:
Any individual the company knows about, whether or not they hold a product yet.
_Avoid_: Customer (when they may not hold a product), Contact, Lead

**Customer**:
A Person who holds at least one Financial Account.
_Avoid_: Client, Account holder

**Financial Account**:
A loan or card a Customer holds, with its balance and arrears as of the last Daily Extract, loaded from the company's source systems and never authored in the CRM.
_Avoid_: Account (ambiguous with user accounts), Product, Contract, Debt

## Sales

**Lead**:
An Opportunity in an early stage (New or Contacted), always for exactly one Person and one product interest.
_Avoid_: Prospect, Enquiry

**Opportunity**:
One attempt to sell one product (a loan or a card) to one Person, moving through a single pipeline to Funded, Declined or Lost.
_Avoid_: Deal (in code and data), Sale

**Declined**:
An Opportunity closed because the credit decision was no.
_Avoid_: Lost (Lost means the customer walked away)

**Contact attempt**:
One try by a sales officer to reach the Person of a Lead, recorded with exactly one outcome: no answer, call back, not interested, qualified or wrong number.
_Avoid_: Call (calls are not placed through the CRM yet), Activity, Touch

**First-contact deadline**:
The time by which a new Lead's owner must record a first Contact attempt, counted in working hours from when the Lead was assigned, as the Deadline policy for its source sets.
_Avoid_: SLA (for leads), Due date

**Next action at**:
When a Lead should next be called: its First-contact deadline until a first Contact attempt, then the callback time a "call back" outcome sets, otherwise empty. The Call list is sorted by it.
_Avoid_: Follow-up date, Reminder

**Call list**:
A sales officer's open Leads, soonest Next action at first, then oldest first.
_Avoid_: Queue (for leads), Work list

**Checklist**:
The documents an Opportunity needs for its product, created from the Checklist template when it reaches Application, each ticked off by the officer.
_Avoid_: Document list, Requirements

**Lead import**:
One file of Leads loaded by a manager, with its counts of created, matched and rejected rows.
_Avoid_: Upload, Daily Extract (that is the source system's file)

**Import pool**:
Imported Leads that wait, unassigned, until an officer has room.
_Avoid_: Backlog, Queue (for leads)

**Referral**:
A Lead a service agent raises for a Person, with a reason.
_Avoid_: Handover, Transfer

**Reached**:
Said of a Contact attempt in which the officer spoke to the Person: its outcome is call back, not interested or qualified.
_Avoid_: Contacted (that is a stage), Successful call

## Service

**Case**:
A customer matter that cannot be answered on the spot, with one owner, a type, and a resolution once closed.
_Avoid_: Ticket, Request (Request is a case type)

**Case deadline**:
The time by which a Case should be resolved, counted in working hours from when it opened, as the Deadline policy for its type sets, and paused while the Case waits on the customer. A Case past it is **overdue**.
_Avoid_: SLA, Due date

**Work order**:
A piece of work a Case needs from the Back office or Card operations Team, with its own owner and deadline.
_Avoid_: Task (a Twenty Task is a notice or a to-do), Back-office request, Ticket

## Work allocation

**Team**:
A group of staff who share one kind of work (for example Loans, Cards or Service), with a lead and, for each member, a limit and an available switch.
_Avoid_: Group, Queue, Department

**Team lead**:
The member of a Team who receives its escalations and unassigned work. Holds the Manager role.
_Avoid_: Supervisor, Manager (Manager is a role, not a person)

**Routing rule**:
A setting that sends a new Lead (or, as a Case routing rule, a new Case) to a Team, by product, source and province (or by case type), checked in priority order.
_Avoid_: Assignment rule, Distribution rule

**Deadline policy**:
A setting that gives the First-contact deadline for a lead source, or the Case deadline for a case type, in working hours.
_Avoid_: SLA policy

**Working calendar**:
The company's working hours and Holidays, against which every deadline is counted.
_Avoid_: Business hours, Schedule

**Escalation**:
A Task given to a Team lead when a deadline is missed or work cannot be assigned.
_Avoid_: Alert, Notification

## Import

**Daily Extract**:
The files the company's source system delivers once a day: its Customers and their Financial Accounts as of one business date.
_Avoid_: Dump, Feed, Debt file
