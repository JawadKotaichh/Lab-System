import SaveButton from "../SaveButton";
import { useSaving } from "../../hooks/useSaving";
import { useFormValidation, ValidationSummary, FieldError, required, numberError } from "../FormValidation";
import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../../api";
import { useNavigate, useParams } from "react-router-dom";
import {
  iconStyle,
  inputForm,
  inputFormAttributeList,
  inputFormAttributeListItem,
  inputFormAttributeListItemInput,
  inputFormAttributeListItemLabel,
  inputFormTitle,
  stateStyle,
} from "../../style";
import type { CreateInsuranceCompanyParams, PageTitle } from "../types";
import { DollarSign, User } from "lucide-react";
import { fetchCurrencies, fetchInsuranceCompany } from "../utils";
import {
  InsuranceApiURL,
  InsuranceMainPageURL,
  listOfAttributesInsuranceCompany,
} from "../data";

const EditInsuranceCompany = ({ title }: PageTitle) => {
  const [state, setState] = useState<string>("");
  const navigate = useNavigate();
  const { insurance_company_id } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const [data, setData] = useState<CreateInsuranceCompanyParams>({
    insurance_company_name: "",
    rate: 0,
    currency: "USD",
  });
  const [allCurrencies, setAllCurrencies] = useState<string[]>([]);
  useEffect(() => {
    setLoading(true);
    fetchCurrencies()
      .then((data) => {
        setAllCurrencies(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(getApiErrorMessage(err, "Could not load currencies"));
        setLoading(false);
      });
  }, []);
  useEffect(() => {
    if (insurance_company_id) {
      fetchInsuranceCompany(insurance_company_id)
        .then((d) => setData(d))
        .catch((err) => {
          console.error("Failed to fetch insurance company data:", err);
          setState(getApiErrorMessage(err, "Could not load insurance company details"));
        });
    }
  }, [insurance_company_id]);

  const handleInputChange = ({
    attributeName,
    value,
  }: {
    attributeName: string;
    value: string;
  }) => {
    setData((prev) => ({
      ...prev,
      [attributeName]: value,
    }));
  };
  const validation = useFormValidation([
    { name: "insurance_company_name", label: "Insurance company name", error: required(data.insurance_company_name, "Insurance company name") },
    { name: "currency", label: "Currency", error: required(data.currency, "Currency") },
    { name: "rate", label: "Rate", error: numberError(data.rate, "Rate", true) },
  ]);
  const { saving, run } = useSaving();
  const handleSave = async () => {
    if (!validation.validate()) { setState(""); return; }
    setState("");
    try {
      if (insurance_company_id) {
        await api.put(InsuranceApiURL + insurance_company_id, data);
      } else {
        await api.post(InsuranceApiURL, data);
      }
      navigate(InsuranceMainPageURL);
    } catch (err: unknown) {
      setState(getApiErrorMessage(err, "Failed to save insurance company"));
    }
  };
  const renderIcon = (iconName: string) => {
    switch (iconName.toLowerCase()) {
      case "dollarsign":
        return <DollarSign className={iconStyle} />;
      case "user":
        return <User className={iconStyle} />;
      default:
        return null;
    }
  };
  if (loading)
    return <div className="p-4">Loading insurance companies currencies…</div>;
  if (error) return <div role="alert" className="m-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{error}</div>;

  return (
    <div className={inputForm}>
      <h1 className={inputFormTitle}>{title}</h1>
      <ValidationSummary validation={validation} />
      <div className={inputFormAttributeList}>
        {listOfAttributesInsuranceCompany.map((i) => (
          <div key={i.attributeName} className={inputFormAttributeListItem}>
            <label htmlFor={validation.id(i.attributeName)} className={inputFormAttributeListItemLabel}>
              {renderIcon(i.icon)}
              <span>{i.subItem}</span>
            </label>
            {i.typeOfInput === "Selection" ? (
              <select
                {...validation.field(i.attributeName)}
                className={inputFormAttributeListItemInput}
                value={
                  data[i.attributeName as keyof CreateInsuranceCompanyParams]
                }
                onChange={(e) =>
                  handleInputChange({
                    attributeName: i.attributeName,
                    value: e.target.value,
                  })
                }
              >
                <>
                  <option value="" disabled>
                    — Select currency —
                  </option>
                  {allCurrencies.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </>
              </select>
            ) : (
              <input
                {...validation.field(i.attributeName)}
                className={inputFormAttributeListItemInput}
                type={i.typeOfInput}
                value={
                  data[i.attributeName as keyof CreateInsuranceCompanyParams] ||
                  ""
                }
                placeholder={i.placeHolder}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
                onChange={(e) =>
                  handleInputChange({
                    attributeName: i.attributeName,
                    value: e.target.value,
                  })
                }
              ></input>
            )}
            <FieldError validation={validation} name={i.attributeName} />
          </div>
        ))}
      </div>

      <SaveButton saving={saving} className="mt-5" onClick={() => void run(handleSave)}>Save</SaveButton>
      {state && <p role="alert" className={stateStyle}>{state}</p>}
    </div>
  );
};
export default EditInsuranceCompany;
