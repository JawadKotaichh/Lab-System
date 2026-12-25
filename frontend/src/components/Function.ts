import { type NavigateFunction } from "react-router-dom";
import api, { getApiErrorMessage } from "../api";
import { FinancialTransactionsApiURL, InsuranceApiURL, labTestApiURL, labTestCategoryApiURL, labTestCategoryCreatePageURL, labTestCreatePageURL, PatientsApiURL, visitsApiURL } from "./data";
import type { Dispatch, SetStateAction } from "react"
import { create_invoice, createVisit, resetPassword } from "./utils";
import type { patientInfo } from "./types";

interface deleteElement {
    elementID:string;
    setError:Dispatch<SetStateAction<string>>;
    
}

const dispatchDeleteEvent = (eventName: string) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(eventName));
  }
};

  const handleDeleteInsuranceCompany = async({elementID,setError}:deleteElement) => {
    if (
      !window.confirm("Are you sure you want to delete this insurance company?")
    )
      return;
    try {
      await api.delete(`${InsuranceApiURL}${elementID}`);
      dispatchDeleteEvent("insurance-company-deleted");
    } catch (err) {
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };

  const handleDeletePatient = async({elementID,setError}:deleteElement) => {
    if (
      !window.confirm("Are you sure you want to delete this patient?")
    )
      return;
    try {
      await api.delete(`${PatientsApiURL}${elementID}`);
      dispatchDeleteEvent("patient-deleted");
    } catch (err) {
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };

const handleDeleteLabTest = async ({elementID,setError}:deleteElement) => {
    if (!window.confirm("Are you sure you want to delete this lab test?")) {
      return;
    }
    try {
      await api.delete(`${labTestApiURL}${elementID}`);
      dispatchDeleteEvent("lab-test-deleted");
    } catch (err) {
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };
  const handleDeleteVisit = async ({elementID,setError}:deleteElement) => {
    if (!window.confirm("Are you sure you want to delete this visit?")) {
      return;
    }
    try {
      await api.delete(`${visitsApiURL}${elementID}`);
      dispatchDeleteEvent("visit-deleted");
    } catch (err) {
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };
  const handleDeleteTransaction = async ({elementID,setError}:deleteElement) => {
    if (!window.confirm("Are you sure you want to delete this transaction?")) {
      return;
    }
    try {
      await api.delete(`${FinancialTransactionsApiURL}${elementID}`);
      window.dispatchEvent(new CustomEvent("financialTransaction-deleted", { detail: { elementID } }));
    } catch (err) {
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };
  const handlePostVisit = async (
   post:boolean,
   visit_id:string,
   setError:Dispatch<SetStateAction<string>>,
  ) => {
    try {
      await api.put(`${visitsApiURL}${visit_id}`, {
        posted: post,
      });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, post ? "Could not post this visit" : "Could not unpost this visit"));
      throw err;
    }
  };
const handleCreateLabTest = (navigate: NavigateFunction) => {
    navigate(labTestCreatePageURL);
  };
const handleDeleteLabTestCategory = async({elementID,setError}:deleteElement) => {
    if (
      !window.confirm("Are you sure you want to delete this lab test category?")
    ) {
      return;
    }
    try {
      await api.delete(`${labTestCategoryApiURL}${elementID}`);
      dispatchDeleteEvent("lab-test-category-deleted");
    } catch (err) {
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };
  const handleCreateLabTestCategory = (navigate: NavigateFunction) => {
    navigate(labTestCategoryCreatePageURL);
  };

const handleNewVisit = async (insurance_company_name:string,patient: patientInfo,navigate: NavigateFunction,setError:Dispatch<SetStateAction<string>>) => {
    try {
      const resp = await createVisit(patient.patient_id);
      const newVisit = resp.data;
      // The server makes the invoice with the visit. Only an older server still needs this request.
      await create_invoice(newVisit._id,patient).catch(() => undefined);
      navigate(`/visits/${newVisit._id}`, {
        state: {
          patientData: {
            ...patient,
            insurance_company_name: insurance_company_name,
          },
        },
      });
    } catch (err: unknown) {
      console.error(err);
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };
  const handleResetPassword = async(patient:patientInfo,navigate:NavigateFunction,setError:Dispatch<SetStateAction<string>>)=>{
    try{ 
      await resetPassword(patient.patient_id);
      alert("Password has been reset successfully!")
    }catch (err: unknown) {
      console.error(err);
      if (err instanceof Error) {
        setError(getApiErrorMessage(err, "Could not complete the request"));
      }
    }
  };

  

  
export{handleDeleteTransaction};
export{handleResetPassword};
export{handleNewVisit};
export{handleDeleteLabTest};
export{handleCreateLabTest};
export {handleDeleteInsuranceCompany};  
export {handleDeletePatient};
export{handleDeleteLabTestCategory};
export{handleDeleteVisit};
export{handleCreateLabTestCategory};
export{handlePostVisit};
