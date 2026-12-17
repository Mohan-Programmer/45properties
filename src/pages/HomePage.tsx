import React from 'react';
import {
  CategoriesSection,
  HeroSection,
  MapSection,
  RentalsDeskSection,
  SearchBarCard,
  SpotlightSection,
  StatsStrip,
} from '../components/HomeTopSections';
import {
  BookVisitSection,
  EmiCalculatorSection,
  FarmCompareSection,
  ForOwnersSection,
  HandpickedSection,
  NeighbourhoodsSection,
  PlotRateBoardSection,
  ProcessSection,
  StorySection,
  VisitOfficeSection,
  WhyUsSection,
} from '../components/HomeBottomSections';

export function HomePage() {
  return (
    <>
      <HeroSection />
      <SearchBarCard />
      <SpotlightSection />
      <HandpickedSection />
      <MapSection />
      <RentalsDeskSection />
      <StatsStrip />
      <CategoriesSection />
      <FarmCompareSection />
      <NeighbourhoodsSection />
      <PlotRateBoardSection />
      <StorySection />
      <WhyUsSection />
      <ProcessSection />
      <EmiCalculatorSection />
      <BookVisitSection />
      <ForOwnersSection />
      <VisitOfficeSection />
    </>
  );
}
