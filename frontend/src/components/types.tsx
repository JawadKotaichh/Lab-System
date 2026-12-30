export type description_only = {
  description?: string;
};
type with_limit = {
  description?: string;
  // When false, only the description is written. The star still follows the limit.
  show_limit?: boolean;
};
export type upper_bound_only = with_limit & {
  upper_bound_value: number;
};

export type lower_bound_only = with_limit & {
  lower_bound_value: number;
};
export type upper_and_lower_bound_only = with_limit & {
  lower_bound_value: number;
  upper_bound_value: number;
};
export type positive_or_negative = with_limit & {
  normal_value: string;
};
// Normal below a dilution. 40 means "<1/40".
export type titer_below = with_limit & {
  titer_limit: number;
};
export type result_suggestions = {
  lab_test_type_id: string;
  value: string;
  use_count: number;
};
export type normal_value_by_gender = {
  description?: string;
  male_normal_value_type:
    | description_only
    | upper_and_lower_bound_only
    | positive_or_negative
    | titer_below
    | upper_bound_only
    | lower_bound_only;
  female_normal_value_type:
    | description_only
    | upper_and_lower_bound_only
    | positive_or_negative
    | titer_below
    | upper_bound_only
    | lower_bound_only;
};

export type NV =
  | description_only
  | upper_and_lower_bound_only
  | upper_bound_only
  | lower_bound_only
  | positive_or_negative
  | titer_below
  | normal_value_by_gender;

export type NVPartial =
  | Partial<description_only>
  | Partial<upper_and_lower_bound_only>
  | Partial<upper_bound_only>
  | Partial<lower_bound_only>
  | Partial<positive_or_negative>
  | Partial<titer_below>
  | Partial<normal_value_by_gender>;

export type NVType =
  | "description_only"
  | "upper_and_lower_bound_only"
  | "upper_bound_only"
  | "lower_bound_only"
  | "positive_or_negative"
  | "titer_below"
  | "normal_value_by_gender";

export type GenderNV =
  | description_only
  | upper_and_lower_bound_only
  | upper_bound_only
  | lower_bound_only
  | positive_or_negative
  | titer_below;
export type GenderType = Exclude<NVType, "normal_value_by_gender">;

export type monthlySummaryInvoicesParams = {
  insurance_company_id: string;
  start_date: Date | string;
  end_date: Date | string;
  currency?: string;
};
export type financialTransactionsSummaryParams = {
  type?: string;
  currency?: string;
  category?: string;
  start_date?: string;
  end_date?: string;
};
export type financial_transaction_summary = {
  type?: string;
  by_currency: Record<string, Record<string, financialTransaction[]>>;
};

export type patientTestResult = {
  lab_test_result_id: string;
  lab_test_type: labTest;
  lab_test_type_id: string;
  result: string;
  prev_result?: string;
  prev_date?: string;
  pdf_order?: number | null;
  pdf_category_order?: number | null;
};

export type patientPanelResult = {
  lab_panel_id: string;
  lab_panel_name: string;
  lab_panel_price: number;
  lab_panel_category_id: string;
  lab_panel_category_name?: string;
  list_of_test_results: patientTestResult[];
  pdf_order?: number | null;
  pdf_category_order?: number | null;
};

export type resultListData = {
  visit_date: string;
  report_date: string;
  check_code: string | null;
  patient: patientInfo;
  visit_id: string;
  list_of_standalone_test_results: patientTestResult[];
  list_of_panel_results: patientPanelResult[];
};

export type InvoiceWrapperProps = {
  invoice_number: number;
  currency: string;
  list_of_lab_panels: labPanel[];
  list_of_tests: labTest[];
  patient: patientInfo;
  visit_date: Date;
  total_price: number;
  adjustment_minor: number;
  patient_insurance_company_rate: number;
  showSignature: boolean;
  check_code?: string | null;
  invoiceData: InvoiceData;
};

export type lab_test_changed = {
  lab_test_id: string;
  new_price: number;
};
export type lab_panel_changed = {
  panel_id: string;
  new_price: number;
};

export type InvoiceData = {
  total_paid: number;
  invoice_number: number;
  visit_id: string;
  adjustment_minor: number;
  list_of_lab_panels: labPanel[];
  list_of_tests: labTest[];
  list_of_lab_tests_ids_changed: lab_test_changed[];
  list_of_lab_panels_ids_changed: lab_panel_changed[];
  visit_date: Date;
  patient_insurance_company_rate: number;
};
export type fetchedInvoiceData = {
  patient: patientInfo;
  invoice_data: InvoiceData;
  currency: string;
  check_code: string | null;
};
export type InvoiceTotalRow = {
  visit_date: string;
  patient_name: string;
  insurance_company_name: string;
  total: number;
  currency: string;
  has_adjustment: boolean;
};
export type MonthlyInvoiceSummary = {
  invoices: InvoiceTotalRow[];
  unavailable_invoice_numbers: number[];
};
export type VisitEditorData = {
  results: resultListData;
  invoice: fetchedInvoiceData;
};
export type updateInvoiceData = {
  list_of_tests?: labTest[];
  list_of_lab_panels?: labPanel[];
  visit_id?: string;
  visit_date?: Date;
  currency?: string;
  adjustment_minor?: number;
  list_of_lab_tests_ids_changed?: lab_test_changed[];
  list_of_lab_panels_ids_changed?: lab_panel_changed[];
  patient_insurance_company_rate?: number;
  total_paid?: number;
};
export type visitResultData = {
  list_of_standalone_test_results: patientTestResult[];
  patient: patientInfo;
  visit_date: string;
  report_date: string;
  check_code?: string | null;
  list_of_panel_results: patientPanelResult[];
  showSignature?: boolean;
};
export type Params = {
  patient_id: string;
  visit_id: string;
};

export type LabTestResult = {
  lab_test_type_id: string;
  lab_panel_name?: string;
  result: string;
};
export type TestResult = {
  name: string;
  result: string;
  unit: string;
  lower_bound: string;
  upper_bound: string;
  lab_panel_name: string;
  lab_test_category_name: string;
};

export type visitResult = {
  lab_test_result_id: string;
  lab_panel_id?: string;
  lab_test_type: labTest;
  lab_panel_name: string;
  result: string;
  lab_test_type_id: string;
};

export type paginatedVisitResults = {
  visit_id: string;
  list_of_results: visitResult[];
  TotalNumberOfLabTestResults: number;
  total_pages: number;
};
export type labPanelsWithIdsList = {
  lab_panel: labPanel;
  list_of_lab_test_ids: string[];
};

export type labTest = {
  lab_test_id: string;
  lab_test_category_name?: string;
  lab_test_category_id: string;
  name: string;
  nssf_id: number;
  unit: string;
  price: number;
  normal_value_list: (
    | upper_and_lower_bound_only
    | upper_bound_only
    | lower_bound_only
    | positive_or_negative
    | titer_below
    | normal_value_by_gender
  )[];
};
export type labPanel = {
  nssf_id?: number;
  id: string;
  panel_name: string;
  lab_tests: labTest[];
  lab_panel_price?: number;
  lab_panel_category_id?: string;
  arabic_name?: string;
  search_words?: string;
  pdf_order?: number | null;
};

export type CreateLabTestParams = {
  lab_test_category_id: string;
  name: string;
  arabic_name: string;
  search_words: string;
  show_on_home_page: boolean;
  pdf_order: number | null;
  nssf_id: number;
  unit: string;
  price: number;
  normal_value_list: (
    | description_only
    | upper_and_lower_bound_only
    | upper_bound_only
    | lower_bound_only
    | positive_or_negative
    | titer_below
    | normal_value_by_gender
  )[];
};
export type CreateLabPanelParams = {
  nssf_id: number;
  lab_panel_price: number;
  panel_name: string;
  list_of_test_type_ids: string[];
  lab_panel_category_id: string;
};
export interface InsuranceFilters {
  insurance_company_name?: string;
  rate?: number;
}
export interface labPanelFilter {
  panel_name?: string;
  nssf_id?: string;
  lab_panel_price?: string;
  lab_panel_category_id?: string;
}
export interface labTestFilters {
  nssf_id?: number;
  name?: string;
  price?: number;
  unit?: string;
  lower_bound?: string;
  upper_bound?: string;
}
export interface lab_test_category_filters {
  lab_test_category_name?: string;
}
export interface patientsFilters {
  name?: string;
  gender?: string;
  insurance_company_id?: string;
  phone_number?: string;
  DOB?: string;
}
export interface visitFilters {
  name?: string;
  insurance_company_name?: string;
  date?: string;
  patient_id?: string;
}
export interface financialTransactionsFilters {
  type?: string;
  category?: string;
  currency?: string;
  start_date?: string;
  end_date?: string;
}
export type patientInfo = {
  patient_id: string;
  name: string;
  gender: string;
  DOB: string;
  phone_number: string;
  insurance_company_id: string;
  insurance_company_name: string;
};

export type PatientParams = {
  patient_id: string;
  visit_id: string;
};

export interface UpdatePatient {
  name?: string;
  DOB?: string;
  gender?: string;
  phone_number?: string;
  insurance_company_name?: string;
}

export interface CreateLabTestType {
  nssf_id: number;
  lab_test_category_id: string;
  name: string;
  unit: string;
  price: number;
  normal_value_list:
    | description_only
    | upper_and_lower_bound_only
    | upper_bound_only
    | lower_bound_only
    | positive_or_negative
    | titer_below
    | normal_value_by_gender;
}

export interface insuranceCompanyParams {
  insurance_company_id: string;
  insurance_company_name: string;
  rate: number;
  currency: string;
}
export interface CreateInsuranceCompanyParams {
  insurance_company_name: string;
  rate: number;
  currency: string;
}
export interface CreateLabTestCategoryParams {
  lab_test_category_id: string;
  lab_test_category_name: string;
}

export interface labTestCategoryParams {
  lab_test_category_id: string;
  lab_test_category_name: string;
  pdf_order?: number | null;
}
export interface transactionType {
  id: string;
  type: string;
}
export interface transactionCategory {
  id: string;
  category: string;
}
export interface transactionCurrency {
  id: string;
  currency: string;
}
export type LabTestTypeParams = {
  lab_test_type_id: string;
};
export type paginatedPatientInfo = {
  total_pages: number;
  TotalNumberOfPatients: number;
  patients: patientInfo[];
};
export type paginatedTestCategoryInfo = {
  total_pages: number;
  TotalNumberOfLabTestCategories: number;
  lab_test_categories: labTestCategoryParams[];
};
export type paginatedVisitData = {
  visitsData: visitData[];
  total_pages: number;
  TotalNumberOfVisits: number;
};
export type paginatedFinancialTransactionsData = {
  financial_transactions: financialTransaction[];
  total_pages: number;
  TotalNumberOfFinancialTransactions: number;
};
export type visitData = {
  posted: boolean;
  visit_id: string;
  currency: string;
  visit_date: Date;
  report_date: Date;
  patient: patientInfo;
  completed_tests_results: number;
  total_tests_results: number;
  total_price: number;
  total_price_with_insurance: number;
  insurance_company_name: string;
  total_paid: number;
};
export type paginatedlabTest = {
  total_pages: number;
  TotalNumberOfTests: number;
  lab_tests: labTest[];
};
export type paginatedlabPanel = {
  total_pages: number;
  TotalNumberOfLabPanels: number;
  lab_panels: labPanel[];
};
export type paginatedInsuranceCompany = {
  total_pages: number;
  TotalNumberOfInsuranceCompanies: number;
  insurance_companies: insuranceCompanyParams[];
};
export interface PaginationParams {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  TotalNumberOfPaginatedItems: number;
  setCurrentPage: (page: number) => void;
  setPageSize: (size: number) => void;
}
export type VisitsInfo = {
  visit_id: string;
  date: string;
  patient_id: string;
};
export type CompletedResultsInfo = {
  visit_id: string;
  countOfCompletedResults: number;
  totalNumberOfTests: number;
  totalPrice: number;
};
export type optionsMenuPages = {
  label: string;
  path: string;
};
export interface MenuParams {
  isMenuOpen: boolean;
  setIsMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

// Create Pages Params
export type attributesParams = {
  subItem: string;
  attributeName: string;
  icon: string;
  typeOfInput: string;
  placeHolder: string;
};
export interface PageTitle {
  title: string;
}

// User params
export type user = {
  user_id: string;
  username: string;
  password: string;
};
export type LoginResponse = {
  ok: boolean;
  user_id?: string;
  username?: string;
  role: string;
};

export type Role = "admin" | "patient";

export type AuthUser = {
  user_id: string;
  username: string;
  role: Role;
};

export type Profile = {
  role: Role;
  name?: string | null;
  username?: string;
  date_of_birth?: string;
  gender?: string;
  phone_number?: string;
  insurance_company_name?: string | null;
};

// financial transactions
export type financialTransaction = {
  id?: string;
  type: string;
  date: string;
  amount: number;
  currency: string;
  description: string;
  category: string;
  visit_id?: string;
};
