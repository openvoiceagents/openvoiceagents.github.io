// Made-up details, so a beginner can try a card at once. Every name, number and place here is invented.
// Keyed by the Genesis id. "say" tells the person who plays the caller what they need to know. The time is filled in when it is used.
(() => {
  const HOURS = '8 am to 8 pm, every day', MONEY = 'US dollars', FIRST = 'None. This is the first call.';
  globalThis.EXAMPLES = {
    'en-healthcare': {
      say: "You're Alex Morgan, born 14 May 1985. Ask for more of your blood pressure tablets, amlodipine. You have three days left.",
      pharmacy_name: 'Maple Street Pharmacy', currency: MONEY, calling_hours: HOURS, contact_channel: 'text message', urgent_days: '2',
      pharmacy_info: 'Address: 12 Maple Street.\nOpen 8 am to 8 pm, Monday to Saturday. Closed on Sunday.\nHome delivery is free and takes one more working day.',
      review_times: 'Repeat requests: the pharmacist looks at them within one working day.\nUrgent requests: the same day if they arrive before 4 pm.',
      urgent_medicines: 'Insulin\nInhalers for asthma\nEpilepsy medicines\nBlood thinners',
      proxy_rules: 'A family member or carer may order for a patient if they are named on the record.',
      patient_record: 'Name: Alex Morgan\nDate of birth: 14 May 1985\nRepeat medicine: amlodipine 5 mg, one a day. Repeats left: 2\nNamed helper: Sam Morgan, partner\nCollection: in the shop',
      prev_call_context: FIRST,
    },
    'en-banking': {
      say: "You're Alex Morgan. The agent calls you. The last four digits of your card are 4417. You didn't make the payment it asks about.",
      bank_name: 'Northlake Bank', currency: MONEY, calling_hours: HOURS, verification_item: 'the last four digits of your card',
      next_steps: 'If the customer made the payment: it goes through and the card keeps working.\nIf they did not: the card is blocked, the payment is stopped and a new card arrives in 3 to 5 working days.\nTo call back safely: use the number on the back of the card.',
      customer_name: 'Alex Morgan', verification_answer: '4417',
      transaction_context: 'Payment of 249.99 US dollars to Brightwave Electronics, online, today. It is on hold.', prev_call_context: FIRST,
    },
    'en-insurance': {
      say: "You're Alex Morgan, policy number NL 20418. Someone drove into the back of your car this morning. Nobody was hurt.",
      insurer_name: 'Harbour Mutual', currency: MONEY, calling_hours: HOURS, next_contact_time: 'within one working day',
      claims_info: 'Take photos of the damage if it is safe.\nKeep receipts for any urgent repair.\nA hire car can be arranged by the handler if the car cannot be driven.',
      claim_number: 'HM-55120', policy_record: 'Policy: NL 20418\nHolder: Alex Morgan\nDate of birth: 14 May 1985\nPhone: ends in 0142\nCovers: car, a blue Toyota Corolla, full cover\nExcess: 300 US dollars',
      open_claims: 'None', prev_call_context: FIRST,
    },
    'en-property': {
      say: "You're Alex Morgan at Flat 4, 18 Cedar Road. Your heating stopped last night and there's no hot water. No one is in danger.",
      property_manager_name: 'Cedar Property Care', currency: MONEY, calling_hours: HOURS,
      property_info: 'Building: 18 Cedar Road, 12 flats.\nOffice hours: 9 am to 5 pm, Monday to Friday.\nRepairs the landlord must make are free for the tenant.',
      priority_rules: 'Emergency, within 4 hours: gas, fire, a big leak or no power.\nUrgent, within 1 day: no heating, no hot water or a broken front door lock.\nRoutine, within 10 days: everything else.',
      emergency_contacts: 'Out-of-hours repairs: 555-0110\nFire, police or ambulance: 911',
      reference_number: 'CR-4471', tenancy_record: 'Tenant: Alex Morgan\nHome: Flat 4, 18 Cedar Road\nPhone: ends in 0142\nAccess: tenant is home after 3 pm',
      repair_history: 'Three months ago: kitchen tap replaced. Closed.', prev_call_context: FIRST,
    },
    'en-education': {
      say: "You're Jordan Lee, Mia's parent. The agent calls you. Mia woke up with a fever, and you forgot to tell the school.",
      school_name: 'Riverside Primary School', calling_hours: '8 am to 5 pm, Monday to Friday', safeguarding_lead: 'Ms Patel', safeguarding_phone: '555-0120',
      absence_categories: 'Illness\nMedical appointment\nFamily emergency\nAgreed leave\nNo reason given',
      school_info: 'After a fever, a child should stay at home for 24 hours after it has gone.\nTo report an absence, call 555-0121 before 8.30 am.',
      contact_name: 'Jordan Lee', contact_relationship: 'parent', pupil_name: 'Mia Lee', pupil_class: 'Year 3, Oak class',
      other_contacts: 'Chris Lee, parent, phone ends in 0177', register_note: 'Marked absent this morning. No message received.', prev_call_context: FIRST,
    },
    'en-hospitality': {
      say: "You're Alex Morgan in room 214. Ask for two extra towels, and ask what time breakfast starts.",
      hotel_name: 'The Lakeside Hotel', currency: MONEY, calling_hours: HOURS,
      hotel_info: 'Check-out: 11 am. Late check-out until 1 pm costs 30 US dollars, if the room is free.\nWi-Fi: free, network Lakeside Guest.\nPool: 7 am to 9 pm.',
      service_times: 'Breakfast: 6.30 am to 10 am, in the Garden Room.\nTowels and room items: about 15 minutes.\nRoom service: 11 am to 10 pm, about 35 minutes.',
      menu: 'Club sandwich, 16. Contains gluten and egg.\nTomato soup, 9. Vegan.\nMargherita pizza, 18. Contains gluten and milk.',
      calling_from: 'Room phone, room 214', guest_record: 'Guest: Alex Morgan\nRoom: 214\nStay: until tomorrow\nNotes: none', open_requests: 'None', prev_call_context: FIRST,
    },
    'en-travel': {
      say: "You're Alex Morgan, booking reference K7P2MX. Your flight to Denver was cancelled. You want to get there as early as you can.",
      business_name: 'Bluebird Air',
      call_details: 'Booking reference: K7P2MX\nPassenger: Alex Morgan, travelling alone with one checked bag\nCancelled flight: BB 204, Chicago to Denver, today at 2.15 pm\nReason: a technical fault\nSeats free: BB 218 today at 6.40 pm, direct, arrives 8.20 pm. BB 230 tomorrow at 7.05 am, direct, arrives 8.45 am.',
      business_facts: 'Moving to another flight is free after a cancellation.\nIf the wait is over 3 hours, the passenger gets a 15 US dollar meal voucher.\nIf they must stay overnight, the hotel and the ride there are paid for.\nInstead of a new flight, they can choose a full refund, paid in 7 working days.',
    },
    'en-retail': {
      say: "You're Alex Morgan, order number 70318, postcode 60614. The running shoes you bought are too small.",
      store_name: 'Fernway Shoes', currency: MONEY, calling_hours: HOURS, check_item: 'the postcode on the order', confirmation_channel: 'email',
      return_rules: 'Returns are free for 30 days after delivery.\nShoes must be unworn and in their box.\nAn exchange for another size is free if it is in stock.',
      label_options: 'A label by email to print at home\nA code to show at any Parcel Point shop, with no printer needed',
      refund_times: 'Card payments: 3 to 5 working days after the parcel reaches us.',
      order_record: 'Order: 70318\nCustomer: Alex Morgan\nPostcode: 60614\nItem: Trail running shoes, size 9, 89 US dollars\nDelivered: 6 days ago\nIn stock now: size 9.5 and size 10', prev_call_context: FIRST,
    },
    'en-home-services': {
      say: "You're Alex Morgan at 27 Birch Lane, phone 555-0142. The tap in your kitchen has been dripping for a week.",
      company_name: 'Clearwater Plumbing', currency: MONEY, calling_hours: HOURS, gas_emergency_number: '911', confirmation_channel: 'text message',
      service_info: 'We cover the whole city, up to 15 miles from the centre.\nWe repair taps, toilets, drains, pipes and water heaters.\nWe do not repair gas appliances.\nAll work has a 12-month guarantee.',
      price_list: 'Standard visit, first hour: 95\nEach extra half hour: 40\nEmergency visit, first hour: 180\nParts are extra, and the plumber agrees the price first.',
      emergency_response: 'A plumber arrives within 2 hours, day or night.',
      available_slots: 'Tomorrow, 9 am to 11 am\nTomorrow, 2 pm to 4 pm\nThe day after tomorrow, 9 am to 11 am', prev_call_context: FIRST,
    },
    'en-logistics': {
      say: "You're Alex Morgan, parcel number SP 88231, postcode 60614, 27 Birch Lane. You were out when the driver came.",
      courier_name: 'Swiftpost', currency: MONEY, calling_hours: HOURS, confirmation_channel: 'text message', extra_check: 'the house number',
      delivery_rules: 'We try to deliver 3 times, then the parcel goes back to the sender.\nChanges for tomorrow must be made before 9 pm today.\nRedelivery is free.',
      parcel_record: 'Parcel: SP 88231\nName: Alex Morgan\nPostcode: 60614\nHouse number: 27\nStreet: Birch Lane\nStatus: at the depot. One try, yesterday at 11.20 am. Nobody was home.\nSignature needed: no',
      allowed_options: 'Deliver again tomorrow, morning or afternoon\nLeave it in a safe place\nCollect from the Oak Street shop, open 9 am to 7 pm', prev_call_context: FIRST,
    },
    'en-hiring': {
      say: "You're Jordan Lee. The agent calls you. You managed Sam Rivera at a café for two years, and they were always on time and good with customers.",
      company_name: 'Harvest Table Restaurants', calling_hours: '9 am to 6 pm, Monday to Friday', recording_notice: '',
      set_questions: 'How do you know the candidate, and for how long?\nWhat was their job?\nHow would you describe their work with customers?\nWere they reliable?\nWould you hire them again?',
      confidentiality_note: 'Only the hiring team sees your answers. The candidate may ask to see them.', other_ways: 'By email, with a short form that takes 5 minutes.',
      referee_name: 'Jordan Lee', candidate_name: 'Sam Rivera', consent_confirmed: 'yes', role_summary: 'Shift supervisor in a busy restaurant.',
      candidate_claims: 'Barista at Corner Café for two years.\nReported to Jordan Lee.', prev_call_context: FIRST,
    },
    'en-public-services': {
      say: "You're Alex Morgan at 27 Birch Lane. Your recycling bin wasn't emptied yesterday.",
      council_name: 'Riverside Town Council', currency: MONEY, calling_hours: '9 am to 5 pm, Monday to Friday', check_item: 'the full name and address',
      service_directory: 'Bins and recycling: missed bins are collected within 2 working days if reported within 48 hours.\nPotholes: checked within 5 working days.\nParking permits: 40 a year, ordered online.\nLibrary: open 10 am to 6 pm, Monday to Saturday.',
      other_authorities: 'Power cuts: the electricity company, 555-0130\nTrains and buses: Riverside Transit, 555-0131',
      urgent_contacts: 'Danger to life: 911\nFallen tree or flooded road: 555-0132, day and night',
      reference_number: 'RTC-3308', case_history: 'Name: Alex Morgan\nAddress: 27 Birch Lane\nBin day: yesterday\nNo open reports.', prev_call_context: FIRST,
    },
  };
  if (typeof module !== 'undefined') module.exports = globalThis.EXAMPLES;
})();
