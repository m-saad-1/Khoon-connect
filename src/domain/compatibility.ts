import type { BloodGroup } from './types';
export const COMPATIBILITY:Record<BloodGroup,readonly BloodGroup[]> = {
  'O-':['O-'], 'O+':['O+','O-'], 'A-':['A-','O-'], 'A+':['A+','A-','O+','O-'],
  'B-':['B-','O-'], 'B+':['B+','B-','O+','O-'], 'AB-':['AB-','A-','B-','O-'], 'AB+':['AB+','AB-','A+','A-','B+','B-','O+','O-']
};
export const compatible = (recipient:BloodGroup, donor:BloodGroup):boolean => COMPATIBILITY[recipient].includes(donor);
export const compatibleGroups = (recipient:BloodGroup):BloodGroup[] => [...COMPATIBILITY[recipient]];
