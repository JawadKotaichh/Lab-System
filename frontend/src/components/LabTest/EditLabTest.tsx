import ActionButton from "../ActionButton";
import { Plus as AddActionIcon, Trash2 as RemoveActionIcon } from "lucide-react";
import SaveButton from "../SaveButton";
import PdfOrderInput, { pdfOrderRule } from "../PdfOrderInput";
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
import type {
  CreateLabTestParams,
  labTestCategoryParams,
  NVType,
  NV,
  NVPartial,
} from "../types";
import {
  Beaker,
  Box,
  DollarSign,
  Hash,
  House,
  Search,
  Tag,
  User,
  Trash2,
} from "lucide-react";
import { fetchAllLabTestTypeCategories, fetchLabTest } from "../utils";
import {
  labTestApiURL,
  labTestMainPageURL,
  listOfAttributesLabTest,
} from "../data";
import {
  guessNVType,
  isUAndL,
  isByGender,
  isLowerOnly,
  isPosNeg,
  isTiter,
  isUpperOnly,
} from "./guessNormalValueType";
import createEmptyNormalValues from "./createEmptyNV";
import GenderNVEditor from "./GenderNVEditor";
import FractionInput from "./FractionInput";
import NormalValueText from "./NormalValueText";
import TiterInput from "./TiterInput";
import normalValueError from "./normalValueError";
import LoadingPage from "../LoadingPage/LoadingPage";

interface EditLabTestProps {
  title: string;
}

const EditLabTest: React.FC<EditLabTestProps> = ({ title }) => {
  const [state, setState] = useState<string>("");
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const { lab_test_id } = useParams();

  const [labTestCategories, setLabTestCategories] = useState<
    labTestCategoryParams[]
  >([]);
  const [data, setData] = useState<CreateLabTestParams>({
    lab_test_category_id: "",
    name: "",
    arabic_name: "",
    search_words: "",
    show_on_home_page: true,
    pdf_order: null,
    nssf_id: 0,
    unit: "",
    price: 0,
    normal_value_list: [],
  });

  const [newNVType, setNewNVType] = useState<NVType>(
    "upper_and_lower_bound_only"
  );

  useEffect(() => {
    if (lab_test_id) {
      fetchLabTest(lab_test_id)
        .then((resp: CreateLabTestParams) => {
          setData({
            lab_test_category_id: resp.lab_test_category_id,
            name: resp.name,
            arabic_name: resp.arabic_name ?? "",
            search_words: resp.search_words ?? "",
            show_on_home_page: resp.show_on_home_page ?? true,
            pdf_order: resp.pdf_order ?? null,
            nssf_id: resp.nssf_id,
            unit: resp.unit,
            price: resp.price,
            normal_value_list: resp.normal_value_list,
          });
        })
        .catch((err) => setState(getApiErrorMessage(err, "Could not load lab test details")));
    }
  }, [lab_test_id]);

  useEffect(() => {
    fetchAllLabTestTypeCategories()
      .then((cats) => {
        setLabTestCategories(cats);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setError(getApiErrorMessage(err, "Could not load lab test categories"));
        setLoading(false);
      });
  }, []);

  type StringKeys = "lab_test_category_id" | "name" | "arabic_name" | "search_words" | "unit";
  type NumberKeys = "nssf_id" | "price";

  const handleStringAttr = (k: StringKeys, value: string) =>
    setData((prev) => ({ ...prev, [k]: value }));

  const handleNumberAttr = (k: NumberKeys, value: string) =>
    setData((prev) => ({ ...prev, [k]: value.trim() === "" ? NaN : Number(value) }));

  const getAttrValue = (k: StringKeys | NumberKeys): string | number => {
    const value = data[k];
    return typeof value === "number" && !Number.isFinite(value) ? "" : value;
  };

  const updateNV = (index: number, patch: NVPartial) => {
    setData((prev) => {
      const next = [...prev.normal_value_list] as NV[];
      next[index] = { ...(next[index] as NV), ...(patch as NV) };
      return { ...prev, normal_value_list: next };
    });
  };

  const replaceNV = (index: number, newObj: NV) => {
    setData((prev) => {
      const next = [...prev.normal_value_list] as NV[];
      next[index] = newObj;
      return { ...prev, normal_value_list: next };
    });
  };

  const removeNV = (index: number) => {
    setData((prev) => {
      const next = prev.normal_value_list.filter((_, i) => i !== index) as NV[];
      return { ...prev, normal_value_list: next };
    });
  };

  const addNV = () => {
    setData((prev) => ({
      ...prev,
      normal_value_list: [
        ...(prev.normal_value_list as NV[]),
        createEmptyNormalValues(newNVType),
      ],
    }));
  };

  const renderIcon = (iconName: string) => {
    const key = iconName.toLowerCase();
    switch (key) {
      case "dollarsign":
        return <DollarSign className={iconStyle} />;
      case "user":
        return <User className={iconStyle} />;
      case "category":
        return <Tag className={iconStyle} />;
      case "unit":
        return <Box className={iconStyle} />;
      case "labtest":
        return <Beaker className={iconStyle} />;
      case "id":
        return <Hash className={iconStyle} />;
      case "home":
        return <House className={iconStyle} />;
      case "search":
        return <Search className={iconStyle} />;
      default:
        return null;
    }
  };

  const validation = useFormValidation([
    { name: "nssf_id", label: "NSSF ID", error: numberError(data.nssf_id, "NSSF ID", false, true) },
    { name: "lab_test_category_id", label: "Category", error: required(data.lab_test_category_id, "Category") },
    { name: "name", label: "Test name", error: required(data.name, "Test name") },
    { name: "price", label: "L", error: numberError(data.price, "L") },
    pdfOrderRule(data.pdf_order),
    ...(data.normal_value_list as NV[]).map((nv, idx) => {
      const label = `Normal value ${idx + 1}`;
      return { name: `normal-value-${idx}`, label, error: normalValueError(nv, label) };
    }),
  ]);
  const { saving, run } = useSaving();
  const handleSave = async () => {
    if (!validation.validate()) { setState(""); return; }
    setState("");
    try {
      if (lab_test_id) {
        await api.put(labTestApiURL + lab_test_id, data);
      } else {
        await api.post(labTestApiURL, data);
      }
      navigate(labTestMainPageURL);
    } catch (err) {
      setState(
        getApiErrorMessage(err, "Could not save lab test")
      );
    }
  };

  if (loading) return <LoadingPage title="Loading lab categories ..." />;
  if (error) return <div role="alert" className="m-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{error}</div>;

  return (
    <div className={inputForm}>
      <h1 className={inputFormTitle}>{title}</h1>
      <ValidationSummary validation={validation} />
      <div className={inputFormAttributeList}>
        {listOfAttributesLabTest.map((i) => {
          const key = i.attributeName;
          const isNumber = key === "nssf_id" || key === "price";
          const isSelection = i.typeOfInput === "Selection";

          return (
            <div className={inputFormAttributeListItem} key={i.subItem}>
              <label htmlFor={validation.id(i.attributeName)} className={inputFormAttributeListItemLabel}>
                {renderIcon(i.icon)}
                <span>{i.subItem}</span>
              </label>

              {isSelection ? (
                <select
                  {...validation.field(i.attributeName)}
                  className={inputFormAttributeListItemInput}
                  value={String(getAttrValue("lab_test_category_id"))}
                  onChange={(e) =>
                    handleStringAttr("lab_test_category_id", e.target.value)
                  }
                >
                  <option value="" disabled>
                    — Select lab test category —
                  </option>
                  {labTestCategories.map((ltc) => (
                    <option
                      key={ltc.lab_test_category_id}
                      value={ltc.lab_test_category_id}
                    >
                      {ltc.lab_test_category_name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...validation.field(i.attributeName)}
                  className={inputFormAttributeListItemInput}
                  type={i.typeOfInput}
                  value={getAttrValue(key)}
                  placeholder={i.placeHolder}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  onChange={(e) =>
                    isNumber
                      ? handleNumberAttr(key, e.target.value)
                      : handleStringAttr(key, e.target.value)
                  }
                />
              )}
              <FieldError validation={validation} name={i.attributeName} />
            </div>
          );
        })}
        <div className={inputFormAttributeListItem}>
          <PdfOrderInput validation={validation} value={data.pdf_order} among="in its category"
            onChange={(pdf_order) => setData((prev) => ({ ...prev, pdf_order }))} />
        </div>
      </div>

      <label className="mt-6 flex w-fit cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={data.show_on_home_page}
          onChange={(e) => setData((prev) => ({ ...prev, show_on_home_page: e.target.checked }))}
        />
        <span>Show this test to patients on the home page</span>
      </label>

      <div className="mt-6 max-w-full space-y-3 px-2 sm:px-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">Normal Values</h2>
          <select
            className="border rounded px-2 py-1"
            value={newNVType}
            onChange={(e) => setNewNVType(e.target.value as NVType)}
          >
            <option value="upper_and_lower_bound_only">
              Upper & Lower Bound
            </option>
            <option value="upper_bound_only">Upper Bound Only</option>
            <option value="lower_bound_only">Lower Bound Only</option>
            <option value="positive_or_negative">Positive / Negative</option>
            <option value="titer_below">Below a dilution</option>
            <option value="normal_value_by_gender">By Gender</option>
            <option value="description_only">Description Only</option>
          </select>
          <ActionButton type="button" onClick={addNV} title="Add normal value" variant="secondary" icon={AddActionIcon}>
            Add
          </ActionButton>
        </div>

        <div className="space-y-4">
          {(data.normal_value_list as NV[]).map((nv, idx) => {
            const t = guessNVType(nv);

            return (
              <div
                key={idx}
                id={validation.id(`normal-value-${idx}`)}
                tabIndex={-1}
                className="rounded-sm border p-3 sm:p-5 shadow-lg shadow-blue-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-sm font-medium">Type:</span>
                    <select
                      className="min-w-0 border rounded px-2 py-1"
                      value={t}
                      onChange={(e) =>
                        replaceNV(
                          idx,
                          createEmptyNormalValues(e.target.value as NVType)
                        )
                      }
                    >
                      <option value="upper_and_lower_bound_only">
                        Upper & Lower Bound
                      </option>
                      <option value="upper_bound_only">Upper Bound Only</option>
                      <option value="lower_bound_only">Lower Bound Only</option>
                      <option value="positive_or_negative">
                        Positive / Negative
                      </option>
                      <option value="titer_below">Below a dilution</option>
                      <option value="normal_value_by_gender">By Gender</option>
                      <option value="description_only">Description Only</option>
                    </select>
                  </div>

                  <ActionButton type="button" onClick={() => removeNV(idx)} title="Remove" aria-label="Remove" variant="remove" icon={RemoveActionIcon}></ActionButton>
                </div>
                <NormalValueText value={nv} onChange={(patch) => updateNV(idx, patch)} />

                {isUAndL(nv) && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <label className="text-sm w-28">Lower bound</label>
                      <FractionInput
                        className="min-w-0 flex-1 border rounded px-2 py-1"
                        value={nv.lower_bound_value}
                        onChange={(next) =>
                          updateNV(idx, { lower_bound_value: next })
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-sm w-28">Upper bound</label>
                      <FractionInput
                        className="min-w-0 flex-1 border rounded px-2 py-1"
                        value={nv.upper_bound_value}
                        onChange={(next) =>
                          updateNV(idx, { upper_bound_value: next })
                        }
                      />
                    </div>
                  </div>
                )}

                {isUpperOnly(nv) && (
                  <div className="flex items-center gap-2">
                    <label className="text-sm w-28">Upper bound</label>
                    <FractionInput
                      className="min-w-0 flex-1 border rounded px-2 py-1"
                      value={nv.upper_bound_value}
                      onChange={(next) =>
                        updateNV(idx, { upper_bound_value: next })
                      }
                    />
                  </div>
                )}

                {isLowerOnly(nv) && (
                  <div className="flex items-center gap-2">
                    <label className="text-sm w-28">Lower bound</label>
                    <FractionInput
                      className="min-w-0 flex-1 border rounded px-2 py-1"
                      value={nv.lower_bound_value}
                      onChange={(next) =>
                        updateNV(idx, { lower_bound_value: next })
                      }
                    />
                  </div>
                )}

                {isTiter(nv) && (
                  <div className="flex items-center gap-2">
                    <label className="text-sm w-28">Normal below</label>
                    <TiterInput
                      className="min-w-0 flex-1 border rounded px-2 py-1"
                      value={nv.titer_limit}
                      onChange={(next) => updateNV(idx, { titer_limit: next })}
                    />
                  </div>
                )}

                {isPosNeg(nv) && (
                  <div className="flex items-center gap-2">
                    <label className="text-sm w-28">Normal value</label>
                    <select
                      className="border rounded px-2 py-1"
                      value={nv.normal_value}
                      onChange={(e) =>
                        updateNV(idx, { normal_value: e.target.value })
                      }
                    >
                      <option value="">— choose —</option>
                      <option value="Positive">Positive</option>
                      <option value="Negative">Negative</option>
                    </select>
                  </div>
                )}

                {isByGender(nv) && (
                  <div className="space-y-3">
                    <fieldset className="min-w-0 border rounded p-2">
                      <legend className="px-1 text-sm font-semibold">
                        Male
                      </legend>
                      <GenderNVEditor
                        value={nv.male_normal_value_type}
                        onChange={(newVal) =>
                          replaceNV(idx, {
                            ...nv,
                            male_normal_value_type: newVal,
                          })
                        }
                      />
                    </fieldset>
                    <fieldset className="min-w-0 border rounded p-2">
                      <legend className="px-1 text-sm font-semibold">
                        Female
                      </legend>
                      <GenderNVEditor
                        value={nv.female_normal_value_type}
                        onChange={(newVal) =>
                          replaceNV(idx, {
                            ...nv,
                            female_normal_value_type: newVal,
                          })
                        }
                      />
                    </fieldset>
                  </div>
                )}
                <FieldError validation={validation} name={`normal-value-${idx}`} />
              </div>
            );
          })}
        </div>
      </div>

      <SaveButton saving={saving} className="mt-5" onClick={() => void run(handleSave)}>Save</SaveButton>
      {state && <p role="alert" className={stateStyle}>{state}</p>}
    </div>
  );
};

export default EditLabTest;
