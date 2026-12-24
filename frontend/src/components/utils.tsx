import { referenceData } from "../referenceCache";
import type {
  CreateLabPanelParams,
  CreateLabTestParams,
  CreatePatientAccountProps,
  fetchedInvoiceData,
  VisitEditorData,
  fetchUserResponse,
  financial_transaction_summary,
  financialTransaction,
  financialTransactionsFilters,
  financialTransactionsSummaryParams,
  insuranceCompanyParams,
  InsuranceFilters,
  lab_test_category_filters,
  labPanelFilter,
  labPanelsWithIdsList,
  labTestCategoryParams,
  labTestFilters,
  LoginResponse,
  monthlySummaryInvoicesParams,
  MonthlyInvoiceSummary,
  paginatedFinancialTransactionsData,
  paginatedlabPanel,
  paginatedlabTest,
  paginatedMixedVisitResults,
  paginatedPatientInfo,
  paginatedTestCategoryInfo,
  paginatedVisitData,
  paginatedVisitResults,
  patientInfo,
  patientsFilters,
  result_suggestions,
  resultListData,
  transactionCategory,
  transactionCurrency,
  transactionType,
  updateInvoiceData,
  visitData,
  visitFilters,
  VisitsInfo,
} from "./types.js";
import api, { refreshAccessToken } from "../api";
import type { labTest } from "./types.js";
import {
  FinancialTransactionsApiURL,
  InsuranceApiURL,
  invoicesApiURL,
  labPanelApiURL,
  labTestCategoryApiURL,
  labTestResultApiURL,
  PatientsApiURL,
  resultSuggestionsApiURL,
  visitsApiURL,
} from "./data.js";

const BOUNDED_LIST_PAGE_SIZE = 100;

const fetchAllBoundedPages = async <T,>(url: string): Promise<T[]> => {
  const items: T[] = [];

  for (let offset = 0; ; offset += BOUNDED_LIST_PAGE_SIZE) {
    const response = await api.get<T[]>(url, {
      params: { limit: BOUNDED_LIST_PAGE_SIZE, offset },
    });
    const page = response.data;
    items.push(...page);

    if (page.length < BOUNDED_LIST_PAGE_SIZE) return items;
  }
};

const fetchVisit = async (visit_id: string): Promise<visitData> => {
  const url = `${visitsApiURL}${visit_id}`;
  const response = await api.get(url);
  return response.data;
};
// Invoice
const rebuildInvoice = async (
  visit_id: string,
): Promise<fetchedInvoiceData> => {
  const url = `${invoicesApiURL}/${visit_id}/rebuild_invoice`;
  const response = await api.get(url);
  return response.data;
};
const create_invoice = async (visit_id: string, patient: patientInfo) => {
  await api.post(`${invoicesApiURL}/${visit_id}/create_empty_invoice`, patient);
};
const fetchInvoice = async (visit_id: string): Promise<fetchedInvoiceData> => {
  const url = `${invoicesApiURL}/${visit_id}/fetch_invoice`;
  const response = await api.get(url);
  return response.data;
};
export const fetchVisitEditor = async (visit_id: string): Promise<VisitEditorData> => {
  const response = await api.get(`/visits/${visit_id}/editor`);
  return response.data;
};
const updateInvoice = async (
  visit_id: string,
  updated_data: updateInvoiceData,
) => {
  await api.put(`${invoicesApiURL}/${visit_id}/update_invoice`, updated_data);
};
const getMonthlyInvoiceSummary = async (
  searchData: monthlySummaryInvoicesParams,
  signal?: AbortSignal,
): Promise<MonthlyInvoiceSummary> => {
  const res = await api.get<MonthlyInvoiceSummary | fetchedInvoiceData[]>(
    `${invoicesApiURL}/${searchData.insurance_company_id}/get_monthly_summary`,
    { params: { ...searchData, include_issues: true }, signal },
  );
  return Array.isArray(res.data)
    ? { invoices: res.data, unavailable_invoice_numbers: [] }
    : res.data;
};
export async function overrideTestPrice(
  visit_id: string,
  lab_test_type_id: string,
  new_price: number,
) {
  return api.put(`/invoices/${visit_id}/override_test_price`, {
    lab_test_id: lab_test_type_id,
    new_price,
  });
}

// Result

const getInsuranceCompanyRate = async (patient_id: string): Promise<number> => {
  const url = `${PatientsApiURL}${patient_id}/get_insurance_company_rate`;
  const response = await api.get(url);
  return response.data;
};
const fetchCurrencies = async (): Promise<string[]> => {
  const url = `${InsuranceApiURL}get_currencies`;
  return referenceData(url, () => fetchAllBoundedPages<string>(url));
};

export async function fetchResultSuggestions(
  lab_test_type_id: string,
  prefix: string,
) {
  const url = `${resultSuggestionsApiURL}/by_test/${lab_test_type_id}`;
  const { data } = await api.get<result_suggestions[]>(url, {
    params: { prefix },
  });
  return data;
}

const trackResultSuggestionUse = async (
  lab_test_type_id: string,
  value: string,
): Promise<void> => {
  await api.post(`${resultSuggestionsApiURL}/use/${lab_test_type_id}`, null, {
    params: { value: String(value) },
  });
};
const fetchLabTestResultsAndPanelsPaginated = async (
  visit_id: string,
  page_number: number,
  page_size: number,
): Promise<paginatedMixedVisitResults> => {
  const url = `${labTestResultApiURL}/page/${visit_id}/${page_size}/${page_number}`;
  const response = await api.get(url);
  return response.data;
};
const fetchResultList = async (visit_id: string, includeIncomplete = false): Promise<resultListData> => {
  const url = `${labTestResultApiURL}/${visit_id}/get_result_list`;
  const response = await api.get(url, { params: includeIncomplete ? { include_incomplete: true } : undefined });
  return response.data;
};

// to remove
const fetchLabTestResultsPaginated = async (
  visit_id: string,
  page_number: number,
  page_size: number,
): Promise<paginatedVisitResults> => {
  const url = `${labTestResultApiURL}/page/${visit_id}/${page_size}/${page_number}`;
  const response = await api.get(url);
  return response.data;
};

const fetchAllLabTest = async (): Promise<labTest[]> => {
  const url = "/lab_test_type/all";
  return fetchAllBoundedPages<labTest>(url);
};
const fetchLabTest = async (
  lab_test_type_id: string,
): Promise<CreateLabTestParams> => {
  const url = `/lab_test_type/${lab_test_type_id}`;
  const response = await api.get(url);
  return response.data;
};
const fetchLabPanel = async (
  lab_panel_id: string,
): Promise<CreateLabPanelParams> => {
  const url = `${labPanelApiURL}/${lab_panel_id}/test_ids`;
  const response = await api.get(url);
  return response.data;
};
const fetchLabPanelWithTests = async (
  lab_panel_id: string,
): Promise<labPanelsWithIdsList> => {
  const url = `${labPanelApiURL}/${lab_panel_id}/test_types`;
  const response = await api.get(url);
  return response.data;
};

const fetchLabPanelsPaginated = async (
  page_number: number,
  page_size: number,
  filters: labPanelFilter = {},
  signal?: AbortSignal,
): Promise<paginatedlabPanel> => {
  const url = `${labPanelApiURL}/page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};

const fetchInsuranceCompaniesPaginated = async (
  page_number: number,
  page_size: number,
  filters: InsuranceFilters = {},
  signal?: AbortSignal,
) => {
  const url = `${InsuranceApiURL}page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};

const fetchAllPatients = async (): Promise<patientInfo[]> => {
  const url = "/patients/all";
  return fetchAllBoundedPages<patientInfo>(url);
};
const fetchAllInsuranceCompanies = async (): Promise<
  insuranceCompanyParams[]
> => {
  const url = "/insurance_company/all";
  return referenceData(url, () => fetchAllBoundedPages<insuranceCompanyParams>(url));
};
const fetchPatient = async (patient_id: string): Promise<patientInfo> => {
  const response = await api.get(`/patients/${patient_id}`);
  return response.data;
};
const fetchInsuranceCompany = async (
  insurance_company_id: string,
): Promise<insuranceCompanyParams> => {
  const response = await api.get(`/insurance_company/${insurance_company_id}`);
  return response.data;
};
const fetchLabTestCategory = async (
  lab_test_category_id: string,
): Promise<labTestCategoryParams> => {
  const response = await api.get(
    `${labTestCategoryApiURL}${lab_test_category_id}`,
  );
  return response.data;
};

export const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export const createVisit = (patientId: string) => {
  return api.post(`/visits/${patientId}`, {
    patient_id: patientId,
    visit_date: new Date().toISOString(),
    posted: false,
    report_date: new Date().toISOString(),
  });
};
export const resetPassword = (patientId: string) => {
  return api.post(`/users/reset_password/${patientId}`, {
    user_id: patientId,
  });
};

const fetchAllLabTestTypeCategories = async (): Promise<
  labTestCategoryParams[]
> => {
  const url = "/lab_test_category/all";
  return referenceData(url, () => fetchAllBoundedPages<labTestCategoryParams>(url));
};

const fetchAllfinancialTransactionsCategories = async (): Promise<
  transactionCategory[]
> => {
  const url = "/financial_transaction/get_all_categories";
  return referenceData(url, () => fetchAllBoundedPages<transactionCategory>(url));
};
const fetchAllfinancialTransactionsCurrencies = async (): Promise<
  transactionCurrency[]
> => {
  const url = "/financial_transaction/get_all_currencies";
  return referenceData(url, () => fetchAllBoundedPages<transactionCurrency>(url));
};
const fetchAllfinancialTransactionsTypes = async (): Promise<
  transactionType[]
> => {
  const url = "/financial_transaction/get_all_types";
  return referenceData(url, () => fetchAllBoundedPages<transactionType>(url));
};

const fetchPatientsPaginated = async (
  page_number: number,
  page_size: number,
  filters: patientsFilters = {},
  signal?: AbortSignal,
): Promise<paginatedPatientInfo> => {
  const url = `${PatientsApiURL}page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};

const fetchLabTestCategoryPaginated = async (
  page_number: number,
  page_size: number,
  filters: lab_test_category_filters,
  signal?: AbortSignal,
): Promise<paginatedTestCategoryInfo> => {
  const url = `${labTestCategoryApiURL}page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};

const fetchLabTestTypePaginated = async (
  page_number: number,
  page_size: number,
  filters: labTestFilters = {},
  signal?: AbortSignal,
): Promise<paginatedlabTest> => {
  const url = `/lab_test_type/page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};

const fetchAllVisits = async (): Promise<VisitsInfo[]> => {
  const url = `/visits/all`;
  return fetchAllBoundedPages<VisitsInfo>(url);
};

const fetchVisitsPaginated = async (
  page_number: number,
  page_size: number,
  filters: visitFilters = {},
  signal?: AbortSignal,
): Promise<paginatedVisitData> => {
  const url = `/visits/page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};
const updateOwnAccount = async (
  username: string,
  password: string,
): Promise<Pick<CreatePatientAccountProps, "username"> & { ok: boolean }> => {
  const response = await api.put("/auth/me", { username, password });
  return response.data;
};
const loginUser = async (
  username: string,
  password: string,
): Promise<LoginResponse> => {
  const response = await api.post("/auth/login", {
    username,
    password,
  });
  return response.data;
};

const fetchUser = async (patient_id: string): Promise<fetchUserResponse> => {
  const url = `/users/${patient_id}`;
  const response = await api.get(url);
  return response.data;
};
const refreshSession = async (): Promise<boolean> => {
  await refreshAccessToken();
  return true;
};

const logoutUser = async (): Promise<void> => {
  await api.post("/auth/logout");
};
async function apiFetch(input: RequestInfo, init: RequestInit = {}) {
  const res = await fetch(input, { ...init, credentials: "include" });

  if (res.status !== 401) return res;

  try { await refreshAccessToken(); }
  catch { return res; }
  return fetch(input, { ...init, credentials: "include" });
}

// Financial Transactions

const fetchFinancialTransactionsPaginated = async (
  page_number: number,
  page_size: number,
  filters: financialTransactionsFilters = {},
  signal?: AbortSignal,
): Promise<paginatedFinancialTransactionsData> => {
  const url = `/financial_transaction/page/${page_size}/${page_number}`;
  const response = await api.get(url, { params: filters, signal });
  return response.data;
};
const fetchFinancialTransaction = async (
  transaction_id: string,
): Promise<financialTransaction> => {
  const response = await api.get(`/financial_transaction/${transaction_id}`);
  return response.data;
};
const getFinancialTransactionsSummary = async (
  searchData: financialTransactionsSummaryParams,
): Promise<financial_transaction_summary> => {
  const res = await api.get(`${FinancialTransactionsApiURL}summary`, {
    params: searchData,
  });
  return res.data;
};
export { getFinancialTransactionsSummary };
export { fetchFinancialTransaction };
export { fetchFinancialTransactionsPaginated };
export { fetchAllfinancialTransactionsCategories };
export { fetchAllfinancialTransactionsCurrencies };
export { fetchAllfinancialTransactionsTypes };
export { apiFetch };
export { fetchUser };
export { loginUser };
export { refreshSession };
export { logoutUser };
export { fetchLabTestCategory };
export { fetchLabPanel };
export { fetchLabTestCategoryPaginated };
export { fetchLabPanelsPaginated };
export { fetchAllLabTest };
export { fetchAllPatients };
export { fetchPatient };
export { fetchAllInsuranceCompanies };
export { fetchAllLabTestTypeCategories };
export { fetchPatientsPaginated };
export { fetchLabTestTypePaginated };
export { fetchLabPanelWithTests };
export { fetchAllVisits };
export { fetchVisitsPaginated };
export { fetchInsuranceCompany };
export { fetchLabTest };
export { fetchInsuranceCompaniesPaginated };
export { fetchLabTestResultsPaginated };
export { fetchInvoice };
export { fetchResultList };
export { updateInvoice };
export { fetchLabTestResultsAndPanelsPaginated };
export { fetchVisit };
export { getInsuranceCompanyRate };
export { rebuildInvoice };
export { create_invoice };
export { getMonthlyInvoiceSummary };
export { fetchCurrencies };
export { trackResultSuggestionUse };
export { updateOwnAccount };
