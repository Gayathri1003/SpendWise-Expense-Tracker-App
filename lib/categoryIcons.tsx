import React from 'react';
import {
  UtensilsCrossed, // Food
  Car, // Transport
  Train, // Metro
  Heart, // Health
  ShoppingBag, // Shopping
  Film, // Entertainment
  Receipt, // Bills
  Circle, // Other
  Briefcase, // Salary
  Gift, // Gift
  TrendingUp, // Other Income
} from 'lucide-react-native';

export const getCategoryIcon = (categoryName: string, size: number = 24, color: string = '#111827') => {
  const normalizedName = categoryName.toLowerCase().trim();
  
  switch (normalizedName) {
    case 'food':
      return <UtensilsCrossed size={size} color={color} />;
    case 'transport':
      return <Car size={size} color={color} />;
    case 'metro':
      return <Train size={size} color={color} />;
    case 'health':
      return <Heart size={size} color={color} />;
    case 'shopping':
      return <ShoppingBag size={size} color={color} />;
    case 'entertainment':
      return <Film size={size} color={color} />;
    case 'bills':
      return <Receipt size={size} color={color} />;
    case 'other':
      return <Circle size={size} color={color} />;
    case 'salary':
      return <Briefcase size={size} color={color} />;
    case 'gift':
      return <Gift size={size} color={color} />;
    case 'other income':
      return <TrendingUp size={size} color={color} />;
    default:
      return <Circle size={size} color={color} />;
  }
};

