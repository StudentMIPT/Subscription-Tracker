/**
 * All user-facing strings live here so a translation can be added later by
 * providing another object with the same shape.
 */
import type { GroupBy, TotalsPeriod } from '@/lib/analytics';
import type { TimeAxis } from '@/lib/charts';
import { formatTime } from '@/lib/locale';
import type { PaymentMethodType } from '@/lib/payment-methods';
import type { BillingPreset, BillingUnit, SubscriptionStatus } from '@/lib/subscription';

export const strings = {
  tabs: {
    subscriptions: 'Subscriptions',
    analytics: 'Analytics',
    settings: 'Settings',
  },
  list: {
    title: 'Subscriptions',
    add: 'Add',
    emptyTitle: 'Subscriptions',
    emptyMessage: 'No subscriptions yet. Tap Add to track your first one.',
    perMonth: 'per month',
    dueSoon: (week: string, month: string) => `Next 7 days: ${week} · next 30 days: ${month}`,
    activeCount: (n: number) => (n === 1 ? '1 active' : `${n} active`),
    showArchived: (n: number) => `Show archived (${n})`,
    hideArchived: 'Hide archived',
    archived: 'Archived',
    searchPlaceholder: 'Search name, plan, category, card…',
    showing: (shown: number, total: number, amount: string) =>
      `Showing ${shown} of ${total} · ${amount} per month`,
    clearFilters: 'Clear',
    noMatches: 'Nothing matches. Try another word or clear the filters.',
    views: { list: 'List', calendar: 'Calendar' },
    orderLabel: 'Order',
    orders: {
      next: 'Next charge',
      cost: 'Monthly cost',
      name: 'Name',
      category: 'By category',
    },
    noCategory: 'No category',
    sectionTotal: (amount: string) => `${amount} per month`,
    /** A row's amount in the totals currency, under the amount it is paid in. */
    converted: (amount: string) => `≈ ${amount}`,
    settingsTitle: 'Subscriptions list',
    settingsHint:
      'Rows paid in another currency can also show the amount in your totals currency, so they compare at a glance.',
    rowAmountBoth: (currency: string) => `Also in ${currency}`,
    rowAmountPaid: 'As paid only',
  },
  calendar: {
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    thisMonth: 'Today',
    /** The month's figures, in the totals currency. */
    paidAndDue: (paid: string, due: string) => `Paid ${paid} · still due ${due}`,
    paid: (amount: string) => `Paid ${amount}`,
    due: (amount: string) => `Due ${amount}`,
    nothing: 'No payments this month.',
    nothingOnDay: 'No payments on this day.',
    nothingLeft: 'Nothing more to pay this month.',
    showMonth: 'Show the whole month',
    showPaid: (n: number) =>
      n === 1
        ? 'Show 1 payment made earlier this month'
        : `Show ${n} payments made earlier this month`,
    hidePaid: 'Hide payments already made',
    /** Accessibility label of a day cell. */
    dayLabel: (date: string, amount: string | null) =>
      amount ? `${date}, payments ${amount}` : date,
    paidTag: 'Paid',
    loggedTag: 'Logged bill',
    settingsTitle: 'Payment calendar',
    settingsHint:
      "How the calendar on the Subscriptions tab shows amounts. The month's paid and still due figures are always in the totals currency.",
    amountsOriginal: 'As paid (₾55.00)',
    amountsConverted: (currency: string) => `In ${currency}`,
  },
  row: {
    today: 'Today',
    tomorrow: 'Tomorrow',
    inDays: (n: number) => `In ${n} days`,
    noDate: 'No date',
    endsOn: (date: string) => `Ends ${date}`,
  },
  form: {
    newTitle: 'New subscription',
    editTitle: 'Edit subscription',
    cancel: 'Cancel',
    save: 'Save',
    name: 'Name',
    namePlaceholder: 'Netflix',
    icon: 'Icon',
    iconBackground: 'Background',
    iconLetter: 'Letter',
    iconAutomatic: 'Automatic colours',
    iconCustomize: 'Customize',
    iconDone: 'Done',
    iconHue: 'Hue',
    iconShade: 'Shade',
    plan: 'Plan (optional)',
    planPlaceholder: 'Pro, Family, Premium…',
    useSuggestion: (option: string) => `Use ${option}`,
    planPrice: (plan: string, price: string, currency: string, billing: 'month' | 'year') =>
      `${plan} · ${price} ${currency}/${billing}`,
    planPricesHint: (asOf: string) =>
      `Approximate prices as of ${asOf}. Tap one to fill in the plan and price, then check it against your receipt.`,
    price: 'Price',
    usualAmount: 'Usual amount',
    variableAmount: 'Amount changes every bill',
    variableAmountHint:
      'For bills like electricity or water. Log each bill below once saved; the usual amount then follows your recent bills.',
    currency: 'Currency',
    billing: 'Billing period',
    every: 'Every',
    nextChargeOn: (date: string) => `Next charge: ${date}`,
    firstPayment: 'First payment after the trial',
    changeDate: 'Change',
    doneDate: 'Done',
    statusSince: (status: string) => `${status} from`,
    startDate: 'Started on',
    spentTitle: 'Total spent',
    spent: (amount: string, charges: number, since: string) =>
      `${amount} in ${charges === 1 ? '1 charge' : `${charges} charges`} since ${since}.`,
    spentHint: 'Counted from the billing schedule and the price of each plan.',
    category: 'Category',
    subcategory: 'Subcategory',
    noSubcategory: 'None',
    status: 'Status',
    paymentMethod: 'Payment method',
    paymentMethodPlaceholder: 'Visa •• 4242',
    notes: 'Notes',
    reminder: 'Reminder',
    reminderDefault: 'As in Settings',
    reminderOff: 'Off',
    reminderCustom: 'Custom days',
    reminderStyleDefault: 'Style as in Settings',
    reminderNote: 'Reminder note',
    reminderNotePlaceholder: 'Note in the reminder, like "Top up the card"',
    notesPlaceholder: 'Shared with family, promo price until March…',
    archive: 'Archive',
    unarchive: 'Move back to list',
    delete: 'Delete subscription',
    deleteConfirmTitle: 'Delete subscription?',
    deleteConfirmMessage: 'This cannot be undone. Archive it instead to keep its history.',
    notFound: 'This subscription no longer exists.',
    errors: {
      name: 'Enter a name.',
      price: 'Enter a price like 9.99.',
      count: 'Enter a whole number from 1 to 999.',
      date: 'Pick a date.',
    },
  },
  paymentMethods: {
    title: 'Payment methods',
    hint: 'Cards and accounts you pay from. A method typed on a subscription is saved here too. Analytics can split spending by payment method and by card country.',
    empty: 'No payment methods yet.',
    add: 'Add payment method',
    edit: 'Edit payment method',
    name: 'Name',
    namePlaceholder: 'Tinkoff Black, Revolut, TBC Visa…',
    type: 'Type',
    bank: 'Bank or provider (optional)',
    bankPlaceholder: 'Tinkoff, Kaspi, TBC…',
    country: 'Country (optional)',
    countryPlaceholder: 'Russia, Kazakhstan, Georgia…',
    last4: 'Last 4 digits (optional)',
    expiry: 'Expires (optional)',
    expiryPlaceholder: 'MM/YY',
    expired: 'Expired',
    expiresSoon: 'Expires soon',
    moveButton: (count: number) =>
      `Move ${count} ${count === 1 ? 'subscription' : 'subscriptions'} to another method`,
    moveTitle: (count: number, target: string) =>
      `Move ${count} ${count === 1 ? 'subscription' : 'subscriptions'} to ${target}?`,
    moveMessage: 'Archived subscriptions stay as they are. Each move is noted in its history.',
    move: 'Move',
    moved: (count: number, target: string) =>
      `Moved ${count} ${count === 1 ? 'subscription' : 'subscriptions'} to ${target}.`,
    active: 'Active',
    activeHint: 'Inactive methods stay on old subscriptions but are not suggested.',
    inactive: 'inactive',
    delete: 'Delete payment method',
    deleteTitle: (name: string) => `Delete ${name}?`,
    deleteMessage: 'Subscriptions that use it keep its name.',
    errors: {
      name: 'Enter a name.',
      last4: 'Enter exactly 4 digits, or leave it empty.',
      expiry: 'Enter the month and year as on the card, like 03/27, or leave it empty.',
      taken: (name: string) => `${name} already exists.`,
    },
    types: {
      card: 'Card',
      mobileWallet: 'Apple Pay / Google Pay',
      eWallet: 'E-wallet (PayPal, YooMoney…)',
      appStore: 'App Store / Google Play',
      bankAccount: 'Bank account',
      phoneBalance: 'Phone balance',
      cash: 'Cash',
      other: 'Other',
    } satisfies Record<PaymentMethodType, string>,
  },
  categories: {
    title: 'Categories',
    hint: 'Each subscription has a category and, optionally, one of its subcategories. Tap a category to see and edit its subcategories.',
    addCategory: 'Add category',
    addSubcategory: '+ Add subcategory',
    newCategory: 'New category',
    newSubcategory: 'New subcategory',
    nameLabel: 'Name',
    rename: (name: string) => `Rename ${name}`,
    delete: 'Delete',
    deleteTitle: (name: string) => `Delete ${name}?`,
    deleteMessage: (used: number, moveTo: string) =>
      used === 0
        ? 'No subscription uses it. Its subcategories are deleted too.'
        : `${used === 1 ? '1 subscription moves' : `${used} subscriptions move`} to ${moveTo}. Its subcategories are deleted too.`,
    deleteSubMessage: (used: number) =>
      used === 0
        ? 'No subscription uses it.'
        : `${used === 1 ? '1 subscription keeps' : `${used} subscriptions keep`} the category without a subcategory.`,
    taken: (name: string) => `${name} already exists here.`,
    subcategoryCount: (n: number) =>
      n === 0 ? 'No subcategories' : n === 1 ? '1 subcategory' : `${n} subcategories`,
  },
  changePlan: {
    button: 'Change plan',
    title: 'Change plan',
    intro: (name: string, current: string) =>
      `${name} is now on ${current}. From the date below the new plan is used and the current one moves to Plan history.`,
    newPlan: 'New plan (optional)',
    startsOn: 'Starts on',
    startsOnHint:
      'The first charge on the new plan. A future date schedules the change: until then the current plan stays.',
    scheduledTitle: 'Scheduled change',
    scheduled: (plan: string, date: string) => `${plan} from ${date}`,
    editScheduled: 'Edit',
    cancelScheduled: 'Cancel change',
    editingScheduled: (date: string) =>
      `You are editing the change scheduled for ${date}. Saving replaces it.`,
    beforeCurrent: 'Pick a date after the current plan started.',
  },
  history: {
    title: 'History',
    pastPlans: 'Plan history',
    created: 'Added',
    archived: 'Archived',
    unarchived: 'Moved back to the list',
    edited: 'Edited',
    planChanged: (date: string) => `Plan changed from ${date}`,
    planScheduled: (date: string) => `Plan change scheduled for ${date}`,
    scheduleCancelled: (date: string) => `Plan change for ${date} cancelled`,
    change: (field: string, from: string, to: string) => `${field}: ${from} → ${to}`,
    empty: 'none',
    statusFrom: (status: string, date: string) => `${status} from ${date}`,
    pastPlan: (plan: string, from: string, to: string) => `${plan}, ${from} to ${to}`,
    since: 'start',
    fields: {
      name: 'Name',
      plan: 'Plan',
      price: 'Price',
      billing: 'Billing',
      nextCharge: 'Next charge',
      startDate: 'Started on',
      category: 'Category',
      status: 'Status',
      paymentMethod: 'Payment method',
      notes: 'Notes',
    },
  },
  currency: {
    searchPlaceholder: 'Search by code or name',
    sections: {
      favourites: 'Favourites',
      inUse: 'Used by your subscriptions',
      all: 'All currencies',
    },
    noRate: 'no rate',
    noRateHint: (currency: string) =>
      `No exchange rate for ${currency} yet. Add one in Settings so totals include this price.`,
    noMatches: 'No currency matches that search.',
  },
  analytics: {
    title: 'Analytics',
    emptyMessage: 'Add an active subscription to see where your money goes.',
    inCurrency: (currency: string) => `All amounts in ${currency}. Change it in Settings.`,
    perMonth: 'per month now',
    perYear: (amount: string) => `${amount} per year`,
    modes: { paid: 'When paid', spread: 'Spread over months' },
    modeHint: {
      paid: 'Each charge counts in the month it was taken.',
      spread:
        'Each charge is divided over the months it pays for, so a yearly plan adds a twelfth to each month.',
    },
    thisMonth: 'This month',
    average: 'Average per month',
    last12: 'Last 12 months',
    vsBefore: 'vs the 12 months before',
    noComparison: 'not enough history',
    change: (percent: number) => `${percent > 0 ? '+' : ''}${percent}%`,
    charts: {
      spentPer: {
        month: 'Spent per month',
        quarter: 'Spent per quarter',
        year: 'Spent per year',
      } satisfies Record<TimeAxis, string>,
      spendingBy: (group: string) => `Spending by ${group.toLowerCase()}`,
      totalsTitle: 'Total spent',
      menuLabel: (title: string) => `Options for ${title}`,
      edit: 'Edit chart…',
      moveUp: 'Move up',
      moveDown: 'Move down',
      delete: 'Delete chart',
      cancel: 'Cancel',
      deleteTitle: (title: string) => `Delete "${title}"?`,
      deleteMessage: 'Only the chart goes; your subscriptions and payments stay as they are.',
      deleteBuiltInMessage:
        'Only the chart goes; your subscriptions and payments stay as they are. You can bring it back at the bottom of this screen.',
      newChart: 'New chart',
      bringBack: (title: string) => `Bring back ${title}`,
      ownFilter: (n: number) =>
        n === 1
          ? 'Counts only what its own filter lets through (1 kind).'
          : `Counts only what its own filter lets through (${n} kinds).`,
      oneBar: 'Only one bar in this period. Pick a longer one to compare.',
      splitBy: 'Split by',
      help: [
        'Tap a bar to see what it was spent on. Faded bars ahead are planned charges from your billing schedule.',
        'Tap a name under the chart to leave it out for a moment; tap again to bring it back. "Choose…" picks which items get their own colour, or hides one for good.',
        "Amounts in other currencies are converted at the rate of their own date: the exact day for the last 90 days, the 1st of the month before that. Planned months use today's rate.",
        'Tap ⋯ to change what the chart shows, move it or delete it.',
      ],
      builder: {
        newTitle: 'New chart',
        editTitle: 'Edit chart',
        cancel: 'Cancel',
        save: 'Save',
        add: 'Add',
        preview: 'Preview',
        name: 'Name',
        x: 'What is each bar?',
        xHint:
          'A step of time draws bars side by side; a group draws one row per item, biggest first.',
        xTime: 'Time',
        xGroup: 'Group',
        stack: 'What do the colours show?',
        stackHint: 'Each bar is split into colours by this.',
        period: 'Which period?',
        planned: 'Add planned charges after this month',
        plannedMonths: 'Months ahead',
        plannedFewer: 'One month fewer',
        plannedMore: 'One month more',
        mode: 'How are charges counted?',
        modes: {
          screen: 'Like the switch on the screen',
          paid: 'When paid',
          spread: 'Spread over months',
        },
        filter: 'Which charges?',
        filterHint:
          "The screen's Filter applies first; this chart's own filter narrows it further. Leave it empty to count everything the screen counts.",
        filterSheetHint:
          'Count only the charges that match, on this chart only. Within one kind any pick counts; across kinds all must match. The Filter at the top of the screen still applies.',
        quick: 'Switches on the card',
        quickHint: 'Change these straight on the chart, without opening this page.',
        quickPeriod: 'Period',
        quickX: 'Split by',
        quickStack: 'Colours',
      },
      axes: {
        month: 'Month',
        quarter: 'Quarter',
        year: 'Year',
      } satisfies Record<TimeAxis, string>,
      stackNone: 'One colour',
    },
    helpLabel: (title: string) => `About ${title}`,
    totals: {
      periods: {
        month: '1M',
        quarter: '3M',
        year: '12M',
        all: 'All',
        custom: 'Custom',
      } satisfies Record<TotalsPeriod, string>,
      from: 'From',
      to: 'To',
      earlier: (end: string) => `${end}: a month earlier`,
      later: (end: string) => `${end}: a month later`,
      sum: (amount: string, since: string) => `${amount} since ${since}`,
      sumBetween: (amount: string, from: string, to: string) => `${amount} from ${from} to ${to}`,
      row: (amount: string, percent: number) => `${amount} · ${percent}%`,
      empty: 'Nothing was charged in this period.',
      showAll: (n: number) => `Show all ${n}`,
      showFewer: 'Show fewer',
    },
    groupByLabel: 'Colours show',
    groupBy: {
      category: 'Category',
      subcategory: 'Subcategory',
      subscription: 'Subscription',
      paymentMethod: 'Payment method',
      country: 'Card country',
      currency: 'Currency',
    } satisfies Record<GroupBy, string>,
    filter: {
      button: 'Filter',
      buttonCount: (n: number) => `Filter · ${n}`,
      title: 'Filter',
      hint: 'Count only the charges that match. Within one kind any pick counts (Entertainment or Music); across kinds all must match (and paid with Revolut). Applies to everything on this screen.',
      clear: 'Clear',
      selectAll: 'Select all',
      selectNone: 'Unselect all',
    },
    choose: {
      button: {
        category: 'Choose categories…',
        subcategory: 'Choose subcategories…',
        subscription: 'Choose subscriptions…',
        paymentMethod: 'Choose payment methods…',
        country: 'Choose countries…',
        currency: 'Choose currencies…',
      } satisfies Record<GroupBy, string>,
      title: {
        category: 'Categories on the chart',
        subcategory: 'Subcategories on the chart',
        subscription: 'Subscriptions on the chart',
        paymentMethod: 'Payment methods on the chart',
        country: 'Card countries on the chart',
        currency: 'Currencies on the chart',
      } satisfies Record<GroupBy, string>,
      hint: (max: number) =>
        `Pick up to ${max} to show in their own colour. The rest are added up as Everything else. Hide takes one off the chart completely. Amounts are totals over the months on the chart.`,
      automatic: 'Use the 5 biggest',
      automaticOn: 'Showing the 5 biggest',
      full: (max: number) =>
        `${max} picked, the most there are colours for. Untick one to pick another.`,
      search: 'Search',
      inColour: 'In their own colour',
      inRest: 'In Everything else',
      offChart: 'Not on the chart',
      hide: 'Hide',
      show: 'Show',
      hideLabel: (name: string) => `Take ${name} off the chart`,
      showLabel: (name: string) => `Put ${name} back on the chart`,
      done: 'Done',
    },
    planned: (month: string) => `${month} (planned)`,
    hiddenAmount: (amount: string) => `Not counting ${amount} you left out of the chart.`,
    nothingPlanned: 'Nothing is planned for this month.',
    everythingElse: 'Everything else',
    noCategory: 'No category',
    fallbacks: {
      noCategory: 'No category',
      noPaymentMethod: 'No payment method',
      noCountry: 'Country not set',
    },
    monthTotal: (month: string, amount: string) => `${month}: ${amount}`,
    nothingThisMonth: 'Nothing was charged this month.',
    loadingRates: 'Downloading past exchange rates…',
  },
  settings: {
    title: 'Settings',
    currencies: 'Currencies',
    currenciesHint:
      'New subscriptions start in the default currency. Favourites are listed first, in this order, whenever you pick a currency.',
    defaultCurrency: 'Default currency',
    totalsCurrency: 'Show totals in',
    totalsCurrencyHint:
      'The monthly total and analytics add everything up in this currency. Until you pick one, it follows the default currency.',
    totalsRounding: 'Totals look like',
    favourites: 'Favourite currencies',
    noFavourites: 'No favourites yet.',
    addFavourite: 'Add favourite',
    moveUp: (currency: string) => `Move ${currency} up`,
    moveDown: (currency: string) => `Move ${currency} down`,
    removeFavourite: (currency: string) => `Remove ${currency} from favourites`,
    rates: 'Exchange rates',
    ratesHint: (base: string) =>
      `Rates are stored per 1 ${base}. They are downloaded once a day when you're online, and the last ones are kept for offline use. A rate you type always wins.`,
    rateCurrency: 'Show rates in',
    rateLabel: (currency: string, shown: string) => `1 ${currency} in ${shown}`,
    rateDefault: 'built-in, approximate',
    rateLive: (date: string) => `market rate, ${date}`,
    rateMissing: 'not set, left out of totals',
    rateCustom: 'yours',
    rateReset: 'Use automatic',
    liveRatesFrom: (date: string) => `Market rates for ${date}.`,
    liveRatesNone: "Rates haven't been downloaded yet, so built-in approximate rates are used.",
    liveRatesUpdate: 'Update rates now',
    liveRatesFailed: "Couldn't download rates. Check your connection and try again.",
    rateError: 'Enter a number above 0, like 92.5.',
    backup: 'Spreadsheet (CSV)',
    backupHint:
      'Export saves all subscriptions, archived ones included, to a CSV file you can keep in Files or open in a spreadsheet. Import adds subscriptions from such a file.',
    export: 'Export to CSV',
    import: 'Import from CSV',
    working: 'Working…',
    exportEmpty: 'There are no subscriptions to export yet.',
    exportFailed: 'Could not export. Try again.',
    importFailed: 'Could not read that file. Pick a CSV file.',
    importTitle: 'Import finished',
    imported: (n: number) => (n === 1 ? 'Added 1 subscription.' : `Added ${n} subscriptions.`),
    skippedDuplicates: (n: number) =>
      n === 1 ? '1 was already in the app.' : `${n} were already in the app.`,
    skippedErrors: (n: number) =>
      n === 1 ? '1 row could not be read:' : `${n} rows could not be read:`,
    errorLine: (line: number, message: string) => `Line ${line}: ${message}`,
    moreErrors: (n: number) => `…and ${n} more.`,
    ok: 'OK',
  },
  payments: {
    title: 'Bills',
    hint: "The usual amount is last year's bill for the same month when known, otherwise the average of your last 3 bills.",
    log: 'Log a bill',
    amount: 'Amount',
    date: 'Paid on',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    amountError: 'Enter an amount like 45.20.',
    empty: 'No bills logged yet.',
    estimate: (amount: string) => `Next bill ≈ ${amount}`,
    spentHint: 'The sum of the bills you logged.',
    approx: (amount: string) => `≈ ${amount}`,
  },
  fullBackup: {
    title: 'Full backup',
    hint: 'Saves everything (subscriptions with their history, categories, payment methods, settings and rates) to one file. Restoring it replaces all data in the app, for example on a new phone.',
    export: 'Save full backup',
    restore: 'Restore from backup',
    confirm: (date: string, subscriptions: number) =>
      `Replace all data in the app with the backup from ${date} (${
        subscriptions === 1 ? '1 subscription' : `${subscriptions} subscriptions`
      })? This can't be undone.`,
    replace: 'Replace all data',
    cancel: 'Cancel',
    restored: 'Backup restored.',
    exportFailed: 'Could not save the backup. Try again.',
    restoreFailed: 'Could not restore the backup. Nothing was changed.',
    notBackup: 'This file is not a backup from this app.',
    tooNew: 'This backup is from a newer version of the app. Update the app, then try again.',
    damaged: (table: string) => `The backup is damaged (${table}).`,
  },
  csv: {
    empty: 'The file is empty.',
    missingColumns: (columns: string) => `Missing columns: ${columns}.`,
    name: 'Name is empty.',
    price: (value: string) => `Price "${value}" is not a number like 9.99.`,
    currency: (value: string) => `Currency "${value}" is not a currency code like USD or EUR.`,
    count: (value: string) => `Billing count "${value}" must be a whole number from 1 to 999.`,
    unit: (value: string, allowed: string) => `Billing unit "${value}" must be one of ${allowed}.`,
    date: (value: string) => `Date "${value}" must look like 2026-10-31.`,
    status: (value: string, allowed: string) => `Status "${value}" must be one of ${allowed}.`,
  },
  reminders: {
    channelName: 'Reminders',
    title: 'Reminders',
    hint: 'Notifications before a subscription renews or a free trial ends. A charge can have up to three, like a week before and the day before. A subscription with its own days in its Reminder field gets one, and each subscription can pick its own style.',
    on: 'On',
    off: 'Off',
    chargeDays: 'Before a charge',
    trialDays: 'Before a trial ends',
    timeLabel: 'Time',
    addExtra: 'Add another reminder',
    styleLabel: 'Style',
    styles: { once: 'Once', untilDone: 'Until done' },
    styleHint: {
      once: 'One notification at each reminder time.',
      untilDone:
        'Comes again until you tap Done, on the notification or on the Subscriptions tab. Repeats stack into one notification and stop after the payment day.',
    },
    repeatLabel: 'Repeat every',
    hours: (n: number) => (n === 1 ? 'hour' : 'hours'),
    done: 'Done',
    openTitle: 'Waiting for Done',
    card: {
      title: (card: string, expiry: string) =>
        `${card} expires at the end of this month (${expiry})`,
      body: (subscriptions: string[]) =>
        `Still paid with it: ${subscriptions.join(', ')}. Move them to your new card in Settings.`,
    },
    open: {
      charge: (amount: string, when: string) => `${amount} ${when}`,
      trial: (when: string) => `Trial ends ${when}`,
    },
    remove: 'Remove',
    extraLabel: (n: number) => `Reminder ${n} before a charge`,
    removeExtra: (n: number) => `Remove reminder ${n}`,
    daysBefore: (n: number) =>
      n === 0 ? 'days before (same day)' : n === 1 ? 'day before' : 'days before',
    time: (hour: number, minute: number) => formatTime(hour, minute),
    charge: {
      title: (name: string, days: number) =>
        days === 0
          ? `${name} renews today`
          : days === 1
            ? `${name} renews tomorrow`
            : `${name} renews in ${days} days`,
      body: (price: string, date: string) => `${price} will be charged on ${date}.`,
    },
    /** The subscription's own note first, then the usual text. */
    withNote: (note: string, body: string) => (note ? `${note}\n${body}` : body),
    trial: {
      title: (name: string, days: number) =>
        days === 0
          ? `${name} trial ends today`
          : days === 1
            ? `${name} trial ends tomorrow`
            : `${name} trial ends in ${days} days`,
      body: (price: string, date: string) =>
        `You'll be charged ${price} on ${date} unless you cancel.`,
    },
  },
  presets: {
    weekly: 'Weekly',
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    yearly: 'Yearly',
    custom: 'Custom',
  } satisfies Record<BillingPreset, string>,
  units: {
    day: (n: number) => (n === 1 ? 'day' : 'days'),
    week: (n: number) => (n === 1 ? 'week' : 'weeks'),
    month: (n: number) => (n === 1 ? 'month' : 'months'),
    year: (n: number) => (n === 1 ? 'year' : 'years'),
  } satisfies Record<BillingUnit, (n: number) => string>,
  statuses: {
    trial: 'Trial',
    active: 'Active',
    paused: 'Paused',
    cancelled: 'Cancelled',
  } satisfies Record<SubscriptionStatus, string>,
};

/** "Monthly", "Yearly", or "Every 2 weeks". */
export function describeBilling(count: number, unit: BillingUnit): string {
  if (count === 1) {
    const single: Record<BillingUnit, string> = {
      day: 'Daily',
      week: strings.presets.weekly,
      month: strings.presets.monthly,
      year: strings.presets.yearly,
    };
    return single[unit];
  }
  if (count === 3 && unit === 'month') return strings.presets.quarterly;
  return `${strings.form.every} ${count} ${strings.units[unit](count)}`;
}
