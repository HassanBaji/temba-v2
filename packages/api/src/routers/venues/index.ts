import { createTRPCRouter } from "#src/trpc";

import { addClosureProcedure as addClosure } from "./addClosure";
import { addCourtProcedure as addCourt } from "./addCourt";
import { addManagerProcedure as addManager } from "./addManager";
import { addVerifierProcedure as addVerifier } from "./addVerifier";
import { byId } from "./byId";
import { cancelGroupLinkRequestProcedure as cancelGroupLinkRequest } from "./cancelGroupLinkRequest";
import { clearLogoProcedure as clearLogo } from "./clearLogo";
import { create } from "./create";
import { deleteCourtProcedure as deleteCourt } from "./deleteCourt";
import { deletePhotoProcedure as deletePhoto } from "./deletePhoto";
import { linkGroupProcedure as linkGroup } from "./linkGroup";
import { list } from "./list";
import { listLinkedGroupsProcedure as listLinkedGroups } from "./listLinkedGroups";
import { listManagedProcedure as listManaged } from "./listManaged";
import { listVerifiersProcedure as listVerifiers } from "./listVerifiers";
import { managedById } from "./managedById";
import { removeManagerProcedure as removeManager } from "./removeManager";
import { removeVerifierProcedure as removeVerifier } from "./removeVerifier";
import { removeClosureProcedure as removeClosure } from "./removeClosure";
import { renameCourtProcedure as renameCourt } from "./renameCourt";
import { searchGroupsToLinkProcedure as searchGroupsToLink } from "./searchGroupsToLink";
import { searchLinkableGroupsProcedure as searchLinkableGroups } from "./searchLinkableGroups";
import { searchManagerUsersProcedure as searchManagerUsers } from "./searchManagerUsers";
import { setCourtSportProcedure as setCourtSport } from "./setCourtSport";
import { sendGroupLinkRequestProcedure as sendGroupLinkRequest } from "./sendGroupLinkRequest";
import { unlinkGroupProcedure as unlinkGroup } from "./unlinkGroup";
import { setDisplayPhotosProcedure as setDisplayPhotos } from "./setDisplayPhotos";
import { setOpeningHoursProcedure as setOpeningHours } from "./setOpeningHours";
import { setPartnerProcedure as setPartner } from "./setPartner";
import { setPricingRulesProcedure as setPricingRules } from "./setPricingRules";
import { setSportsProcedure as setSports } from "./setSports";
import { softArchiveProcedure as softArchive } from "./softArchive";
import { unarchiveProcedure as unarchive } from "./unarchive";
import { update } from "./update";
import { updateBookingSettingsProcedure as updateBookingSettings } from "./updateBookingSettings";
import { updateCancellationPolicyProcedure as updateCancellationPolicy } from "./updateCancellationPolicy";
import { updateDetails } from "./updateDetails";
import { uploadLogoProcedure as uploadLogo } from "./uploadLogo";
import { uploadPhotoProcedure as uploadPhoto } from "./uploadPhoto";

export const venuesRouter = createTRPCRouter({
  list,
  listManaged,
  managedById,
  addManager,
  removeManager,
  searchManagerUsers,
  byId,
  create,
  update,
  updateDetails,
  updateBookingSettings,
  updateCancellationPolicy,
  setOpeningHours,
  setPricingRules,
  addClosure,
  removeClosure,
  addCourt,
  renameCourt,
  setCourtSport,
  deleteCourt,
  uploadLogo,
  clearLogo,
  uploadPhoto,
  deletePhoto,
  setDisplayPhotos,
  softArchive,
  unarchive,
  setPartner,
  setSports,
  addVerifier,
  removeVerifier,
  listVerifiers,
  listLinkedGroups,
  searchLinkableGroups,
  sendGroupLinkRequest,
  cancelGroupLinkRequest,
  unlinkGroup,
  searchGroupsToLink,
  linkGroup,
});
