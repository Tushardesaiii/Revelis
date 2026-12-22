declare module 'react-native-deck-swiper' {
  import { Component } from 'react';
  import { ViewStyle } from 'react-native';

  export interface SwiperProps<T> {
    cards: T[];
    renderCard: (cardData: T, cardIndex: number) => React.ReactNode;
    onSwiped?: (cardIndex: number) => void;
    onSwipedLeft?: (cardIndex: number) => void;
    onSwipedRight?: (cardIndex: number) => void;
    onSwipedTop?: (cardIndex: number) => void;
    onSwipedBottom?: (cardIndex: number) => void;
    onSwipedAll?: () => void;
    cardIndex?: number;
    backgroundColor?: string;
    stackSize?: number;
    stackScale?: number;
    stackSeparation?: number;
    verticalSwipe?: boolean;
    horizontalSwipe?: boolean;
    infinite?: boolean;
    showSecondCard?: boolean;
    animateCardOpacity?: boolean;
    dragStart?: () => void;
    dragEnd?: () => void;
    containerStyle?: ViewStyle;
    cardStyle?: ViewStyle;
  }

  export default class Swiper<T> extends Component<SwiperProps<T>> {}
}
