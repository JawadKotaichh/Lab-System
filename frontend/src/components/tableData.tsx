import ActionButton from "./ActionButton";
import NewVisitButton from "./NewVisitButton";
import { formatMoney } from "./Invoice/invoicePricing";
import { labDay } from "./utils";
import { Trash2 as RemoveActionIcon } from "lucide-react";
import React from "react";
import { Link, type NavigateFunction } from "react-router-dom";
import { FileText, RotateCw } from "lucide-react";
import type {
  insuranceCompanyParams,
  labTest,
  labTestCategoryParams,
  lower_bound_only,
  normal_value_by_gender,
  patientInfo,
  positive_or_negative,
  upper_and_lower_bound_only,
  upper_bound_only,
  description_only,
  visitData,
  financialTransaction,
  // user,
} from "./types";
import {
  InsuranceEditPageURL,
  labTestCategoryEditPageURL,
  labTestEditPageURL,
  visitEditPageURL,
} from "./data";
import {
  handleDeleteInsuranceCompany,
  handleDeleteLabTest,
  handleDeleteLabTestCategory,
  handleDeletePatient,
  handleDeleteTransaction,
  handleDeleteVisit,
  handleNewVisit,
  handleResetPassword,
} from "./Function";
import { Trash2 } from "lucide-react";
import { ColumnFilter } from "./react-table/ColumnFilter";
import { DateRangeFilter } from "./react-table/DateRangeFilter";
import type { ColumnDef } from "@tanstack/react-table";
import renderNormalValue from "./renderNormalValue";
import { PostResultCheckbox } from "./PostResultCheckbox";

type SelectOption = { value: string; label: string };

export interface LabTestColumnOptions {
  labTestCategoryOptions?: { value: string; label: string }[];
}

type FinancialTransactionColumnOptions = {
  currencyOptions?: SelectOption[];
  typeOptions?: SelectOption[];
  categoryOptions?: SelectOption[];
};

export function getInsuranceCompanyColumns(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void,
  setError: React.Dispatch<React.SetStateAction<string>>
): ColumnDef<insuranceCompanyParams>[] {
  return [
    {
      accessorKey: "insurance_company_name",
      cell: ({ row }) => {
        const insuranceCompanyId = row.original.insurance_company_id;
        const insuranceCompanyName = row.original.insurance_company_name;
        return (
          <Link to={`${InsuranceEditPageURL}${insuranceCompanyId}`} title="Edit insurance company" className="text-blue-600 hover:underline cursor-pointer">
            {insuranceCompanyName}
          </Link>
        );
      },
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search name"
          label="Name"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),

    },
    {
      accessorKey: "rate",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search rate"
          label="Rate"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "currency",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search currency"
          label="Currency"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => {
        const company = row.original;
        return (
          <div className="flex justify-center">
            <ActionButton type="button" onClick={() =>
                handleDeleteInsuranceCompany({
                  elementID: company.insurance_company_id,
                  setError,
                })
              } title="Delete insurance company" aria-label="Delete insurance company" variant="remove" icon={RemoveActionIcon}></ActionButton>
            {/* <MeatballsMenu
              items={[
                {
                  label: "Delete",
                  onClick: () =>
                    handleDeleteInsuranceCompany({
                      elementID: company.insurance_company_id,
                      setError,
                    }),
                  className: "text-red-600",
                },
              ]}
            /> */}
          </div>
        );
      },
    },
  ];
}

export function getPatientsColumns(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void,
  setError: React.Dispatch<React.SetStateAction<string>>
): ColumnDef<patientInfo>[] {
  return [
    {
      accessorKey: "name",
      cell: ({ row }) => {
        const patientId = row.original.patient_id;
        const patient_name = row.original.name;
        return (
          <Link to={`/patients/edit-patient/${patientId}`} title="Edit patient" className="text-blue-600 hover:underline cursor-pointer">
            {patient_name}
          </Link>
        );
      },
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search name"
          label="Name"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "gender",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search gender"
          label="Gender"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
          options={[
            { value: "Male", label: "Male" },
            { value: "Female", label: "Female" },
          ]}
        />
      ),
    },
    {
      accessorKey: "DOB",
      cell: ({ getValue }) => {
        const iso = getValue<string>() ?? "";
        return iso.split("T")[0];
      },
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          inputType="date"
          column={column}
          placeholder="Search DOB"
          label="DOB"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "insurance_company_name",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search insurance company"
          label="Insurance Company"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "phone_number",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search phone number"
          label="Phone Number"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => {
        const {
          name,
          insurance_company_id,
          gender,
          DOB,
          phone_number,
          patient_id,
          insurance_company_name,
        } = row.original;
        const patient = {
          patient_id,
          name,
          gender,
          DOB,
          phone_number,
          insurance_company_id,
          insurance_company_name,
        };
        return (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => handleResetPassword(patient, navigate, setError)}
              title="Reset password"
              aria-label="Reset password"
              className="h-9 w-9 rounded-full grid place-items-center border border-gray-300
             bg-white text-blue-600
             hover:bg-blue-600 hover:text-white
             active:scale-95 transition cursor-pointer"
            >
              <RotateCw className="h-5 w-5 text-current" />
            </button>
            <NewVisitButton
              onCreate={() =>
                handleNewVisit(
                  insurance_company_name,
                  patient,
                  navigate,
                  setError
                )
              }
            />
            <ActionButton type="button" onClick={() =>
                handleDeletePatient({
                  elementID: patient_id,
                  setError,
                })
              } title="Delete patient" aria-label="Delete patient" variant="remove" icon={RemoveActionIcon}></ActionButton>
            {/* <MeatballsMenu
              items={[
                // {
                //   label: "Delete",
                //   onClick: () =>
                //     handleDeletePatient({
                //       elementID: patient_id,
                //       setError,
                //     }),
                //   className: "text-red-600",
                // },
                {
                  label: "New Visit",
                  onClick: () =>
                    handleNewVisit(
                      insurance_company_name,
                      patient,
                      navigate,
                      setError
                    ),
                  className: "text-blue-600",
                },
              ]}
            /> */}
          </div>
        );
      },
    },
  ];
}

export function getLabTestColumns(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void,
  setError: React.Dispatch<React.SetStateAction<string>>,
  options?: LabTestColumnOptions
): ColumnDef<labTest>[] {
  const { labTestCategoryOptions } = options ?? {};
  type BoundsNV =
    | upper_and_lower_bound_only
    | upper_bound_only
    | lower_bound_only;
  type NormalValue = BoundsNV | positive_or_negative | normal_value_by_gender;
  type GenderInnerNV = BoundsNV | positive_or_negative | description_only;
  const isBoundsNV = (x: GenderInnerNV): x is BoundsNV =>
    "upper_bound_value" in x || "lower_bound_value" in x;
  const fmtBounds = (x: BoundsNV) => {
    if ("upper_bound_value" in x && "lower_bound_value" in x) {
      return `> ${x.lower_bound_value} < ${x.upper_bound_value}`;
    }
    if ("upper_bound_value" in x) return `< ${x.upper_bound_value}`;
    return `> ${x.lower_bound_value}`;
  };

  const fmtGenderInner = (x: GenderInnerNV) => {
    if ("normal_value" in x) return x.normal_value;
    if (isBoundsNV(x)) return fmtBounds(x);
    if ("description" in x) return x.description || "—";
    return "—";
  };

  const toNormalValueText = (row: labTest): string => {
    return (row.normal_value_list ?? [])
      .map((nv: NormalValue) => {
        const desc = nv.description ? `(${nv.description}) ` : "";
        if (
          "male_normal_value_type" in nv &&
          "female_normal_value_type" in nv
        ) {
          return `${desc}M: ${fmtGenderInner(
            nv.male_normal_value_type
          )} | F: ${fmtGenderInner(nv.female_normal_value_type)}`;
        }
        if ("normal_value" in nv) {
          return `${desc}${nv.normal_value}`;
        }
        return `${desc}${fmtBounds(nv)}`;
      })
      .join(" | ");
  };
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <ColumnFilter
          withFilter
          column={column}
          placeholder="Search name"
          label="Lab Test"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      cell: ({ row }) => {
        const labTestId = row.original.lab_test_id;
        const labTestName = row.original.name;
        return (
          <Link to={`${labTestEditPageURL}${labTestId}`} title="Edit lab test" className="text-blue-600 hover:underline cursor-pointer">
            {labTestName}
          </Link>
        );
      },
    },
    {
      accessorKey: "nssf_id",
      header: ({ column }) => (
        <ColumnFilter
          withFilter
          column={column}
          placeholder="Search NSSF ID"
          label="NSSF ID"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "lab_test_category_name",
      header: ({ column }) => (
        <ColumnFilter
          withFilter
          column={column}
          placeholder="Search lab category"
          label="Category"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
          options={labTestCategoryOptions}
        />
      ),
    },
    {
      accessorKey: "unit",
      header: ({ column }) => (
        <ColumnFilter
          withFilter
          column={column}
          placeholder="Search unit"
          label="Unit"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "price",
      header: ({ column }) => (
        <ColumnFilter
          withFilter
          column={column}
          placeholder="Search L"
          label="L"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      id: "normal_value",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder=""
          label="Normal Value"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      accessorFn: (row) => toNormalValueText(row),
      enableSorting: false,
      cell: ({ row }) => {
        const list = row.original.normal_value_list ?? [];
        if (!list.length) return <span className="text-gray-400">—</span>;
        return (
          <div className="text-left">
            {list.map((nv, i) => (
              <div key={i}>{renderNormalValue(nv)}</div>
            ))}
          </div>
        );
      },
    },

    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <ActionButton type="button" onClick={() =>
              handleDeleteLabTest({
                elementID: row.original.lab_test_id,
                setError,
              })
            } title="Delete lab test" aria-label="Delete lab test" variant="remove" icon={RemoveActionIcon}></ActionButton>
        </div>
      ),
    },
  ];
}

export function getLabTestCategoryColumns(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void,
  setError: React.Dispatch<React.SetStateAction<string>>
): ColumnDef<labTestCategoryParams>[] {
  return [
    {
      accessorKey: "lab_test_category_name",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search name"
          label="Category Name"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      cell: ({ row }) => {
        const labTestCategoryId = row.original.lab_test_category_id;
        const labTestCategoryName = row.original.lab_test_category_name;
        return (
          <Link to={`${labTestCategoryEditPageURL}${labTestCategoryId}`} title="Edit lab test category" className="text-blue-600 hover:underline cursor-pointer">
            {labTestCategoryName}
          </Link>
        );
      },
    },

    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => {
        const { lab_test_category_id } = row.original;
        return (
          <div className="flex justify-center">
            <ActionButton type="button" onClick={() =>
                handleDeleteLabTestCategory({
                  elementID: lab_test_category_id,
                  setError,
                })
              } title="Delete lab test category" aria-label="Delete lab test category" variant="remove" icon={RemoveActionIcon}></ActionButton>
            {/* <MeatballsMenu
              items={[
                {
                  label: "Delete",
                  onClick: () =>
                    handleDeleteLabTestCategory({
                      elementID: lab_test_category_id,
                      setError,
                    }),
                  className: "text-red-600",
                },
              ]}
            /> */}
          </div>
        );
      },
    },
  ];
}

export function getVisitsColumns(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void,
  setError: React.Dispatch<React.SetStateAction<string>>,
  onPostedChange: (visitId: string, posted: boolean) => void
): ColumnDef<visitData>[] {
  return [
    {
      accessorKey: "visit_date",
      cell: ({ row, getValue }) => {
        const iso = getValue<string>() ?? "";
        const dateOnly = iso.split("T")[0];
        const visitId = row.original.visit_id;

        return (
          <button
            type="button"
            onClick={() => navigate(`/result/${visitId}`)}
            className="text-blue-800 hover:underline cursor-pointer"
            title="Open result PDF"
          >
            {dateOnly}
          </button>
        );
      },
      // header: ({ column }) => (
      //   <ColumnFilter
      //     withFilter={true}
      //     inputType="date"
      //     column={column}
      //     placeholder="Search visit date"
      //     label="Date"
      //     showFilter={!!showFilters[column.id]}
      //     toggleShowFilter={() => toggleFilter(column.id)}
      //   />
      // ),
      header: ({ column }) => (
        <DateRangeFilter
          withFilter={true}
          column={column}
          label="Date"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "patient.name",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search patient name"
          label=" Name"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "insurance_company_name",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search insurance company"
          label="Insurance Company"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "patient.phone_number",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          inputType="tel"
          placeholder="Search phone number"
          label="Phone Number"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "total_price_with_insurance",
      cell: ({ row }) => {
        const visitId = row.original.visit_id;
        const currency = row.original.currency ?? "USD";
        const raw = row.original.total_price_with_insurance ?? 0;
        const value = formatMoney(raw, currency);
        return (
          <button
            type="button"
            onClick={() => navigate(`/invoice/${visitId}`)}
            className="whitespace-nowrap text-blue-800 hover:underline cursor-pointer"
            title="Open invoice PDF"
          >
            {value}
          </button>
        );
      },
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search price"
          label="Net total"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "total_paid",
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatMoney(row.original.total_paid, row.original.currency ?? "USD")}
        </span>
      ),
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search total paid"
          label="Paid"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      enableSorting: false,
    },
    {
      id: "remaining",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search remaining"
          label="Remaining"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      accessorFn: (row) =>
        (row.total_price_with_insurance ?? 0) - (row.total_paid ?? 0),
      cell: ({ row }) => {
        const currency = row.original.currency ?? "USD";
        const net = row.original.total_price_with_insurance ?? 0;
        const paid = row.original.total_paid ?? 0;
        const remaining = Math.max(0, net - paid);
        const value = formatMoney(remaining, currency);

        return (
          <span className={`whitespace-nowrap ${remaining !== 0 ? "text-red-600" : ""}`}>
            {value}
          </span>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: "completed_tests_results",
      cell: ({ row }) => {
        const {
          completed_tests_results,
          visit_id,
          patient,
          insurance_company_name,
          total_tests_results,
        } = row.original;
        return (
          <Link to={`${visitEditPageURL}${visit_id}`} state={{patientData: {...patient, insurance_company_name}}}
            title="Edit Visit" className="text-blue-600 hover:underline cursor-pointer">
            {completed_tests_results} / {total_tests_results}
          </Link>
        );
      },
      enableSorting: false,
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          inputType="number"
          placeholder="Search Completed"
          label="Completed / Total"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => {
        const { visit_id, posted } = row.original;
        return (
          <div className="flex justify-center gap-4">
            <PostResultCheckbox
              visitId={visit_id}
              posted={posted}
              onPostedChange={onPostedChange}
              setError={setError}
            />
            <ActionButton type="button" onClick={() =>
                handleDeleteVisit({
                  elementID: visit_id,
                  setError,
                })
              } title="Delete visit" aria-label="Delete visit" variant="remove" icon={RemoveActionIcon}></ActionButton>
          </div>
        );
      },
      // {
      //   id: "actions",
      //   enableSorting: false,
      //   header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      //   cell: ({ row }) => {
      //     const { visit_id, patient, insurance_company_name, posted } =
      //       row.original;
      //     return (
      //       <div className="flex justify-center gap-4">
      //         <MeatballsMenu
      //           items={[
      //             {
      //               label: "Edit",
      //               onClick: () =>
      //                 navigate(`${visitEditPageURL}${visit_id}`, {
      //                   state: {
      //                     patientData: {
      //                       ...patient,
      //                       insurance_company_name: insurance_company_name,
      //                     },
      //                   },
      //                 }),
      //             },
      //             {
      //               label: "Preview Result",
      //               onClick: () => navigate(`/result/${visit_id}`),
      //               className: "text-blue-800",
      //             },
      //             {
      //               label: "View Invoice",
      //               onClick: () => navigate(`/invoice/${visit_id}`),
      //               className: "text-blue-800",
      //             },
      //             {
      //               label: "Delete",
      //               onClick: () =>
      //                 handleDeleteVisit({
      //                   elementID: visit_id,
      //                   setError,
      //                 }),
      //               className: "text-red-600",
      //             },
      //           ]}
      //         />
      //       </div>
      //     );
      //   },
    },
  ];
}

export function getFinancialTransactionColumns(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void,
  setError: React.Dispatch<React.SetStateAction<string>>,
  options?: FinancialTransactionColumnOptions
): ColumnDef<financialTransaction>[] {
  const { currencyOptions, typeOptions, categoryOptions } = options ?? {};
  return [
    {
      accessorKey: "date",
      cell: ({ row, getValue }) => {
        const dateOnly = labDay(getValue<string>() ?? "");
        const transactionId = row.original.id;
        const category = row.original.category;

        return (
          category === "Visit By System" ? <span>{dateOnly}</span> :
          <Link to={`/financial-transactions/${transactionId}`} title="Edit Transaction" className="text-blue-600 hover:underline cursor-pointer">
            {dateOnly}
          </Link>
        );
      },
      header: ({ column }) => (
        <DateRangeFilter
          withFilter={true}
          column={column}
          label="Date"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "type",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search type"
          label="Type"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
          options={typeOptions}
        />
      ),
    },
    {
      accessorKey: "category",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search category"
          label="Category"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
          options={categoryOptions}
        />
      ),
    },
    {
      accessorKey: "amount",
      cell: ({ row }) => {
        const currency = row.original.currency ?? "USD";
        const type = (row.original.type ?? "").toLowerCase();

        const amountText = formatMoney(row.original.amount, currency);

        const amountClass =
          type === "expense"
            ? "text-red-600"
            : type === "income"
            ? "text-blue-600"
            : "text-gray-800";

        return <span className={amountClass}>{amountText}</span>;
      },
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search amount"
          label="Amount"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "description",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search description"
          label="Description"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
    },
    {
      accessorKey: "currency",
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          column={column}
          placeholder="Search currency"
          label="Currency"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
          options={currencyOptions}
        />
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => {
        const { id, category } = row.original;
        return (
          <div className="flex justify-center gap-4">
            <ActionButton type="button" disabled={category === "Visit By System"} onClick={() =>
                handleDeleteTransaction({
                  elementID: id!,
                  setError,
                })
              } title="Delete transaction" aria-label="Delete transaction" variant="remove" icon={RemoveActionIcon}></ActionButton>
          </div>
        );
      },
    },
  ];
}

export function getVisitsColumnsUser(
  navigate: NavigateFunction,
  showFilters: Record<string, boolean>,
  toggleFilter: (id: string) => void
  // setError: React.Dispatch<React.SetStateAction<string>>
): ColumnDef<visitData>[] {
  return [
    {
      accessorKey: "visit_date",
      cell: ({ getValue }) => {
        const iso = getValue<string>() ?? "";
        return iso.split("T")[0];
      },
      header: ({ column }) => (
        <ColumnFilter
          withFilter={true}
          inputType="date"
          column={column}
          placeholder="Search visit date"
          label="Date"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      sortingFn: (rowA, rowB, columnId) => {
        const a = (rowA.getValue(columnId) as string).toLowerCase();
        const b = (rowB.getValue(columnId) as string).toLowerCase();
        return a.localeCompare(b);
      },
    },
    {
      accessorKey: "total_price_with_insurance",
      cell: ({ row }) => formatMoney(row.original.total_price_with_insurance, row.original.currency ?? "USD"),
      header: ({ column }) => (
        <ColumnFilter
          withFilter={false}
          column={column}
          placeholder="Search price"
          label="Price"
          showFilter={!!showFilters[column.id]}
          toggleShowFilter={() => toggleFilter(column.id)}
        />
      ),
      sortingFn: (rowA, rowB, columnId) => {
        const a = parseFloat(rowA.getValue(columnId) as string) || 0;
        const b = parseFloat(rowB.getValue(columnId) as string) || 0;
        return a - b;
      },
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <div className="text-xl mt-4 text-center">Actions</div>,
      cell: ({ row }) => {
        const { visit_id } = row.original;
        return (
          <div className="flex justify-center gap-4">
            <button
              type="button"
              onClick={() => navigate(`/result/${visit_id}`)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              View results
            </button>
          </div>
        );
      },
    },
  ];
}
