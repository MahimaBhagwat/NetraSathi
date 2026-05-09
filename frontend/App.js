import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AdminHomeScreen from './screens/AdminHomeScreen';
import ReviewQuestionsScreen from './screens/ReviewQuestionsScreen';
import AnswerKeyScreen from './screens/AnswerKeyScreen';
import StudentExamScreen from './screens/StudentExamScreen';

const Stack = createStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false }}
        initialRouteName="AdminHome"
      >
        <Stack.Screen name="AdminHome"        component={AdminHomeScreen}        />
        <Stack.Screen name="ReviewQuestions"  component={ReviewQuestionsScreen}  />
        <Stack.Screen name="AnswerKey"        component={AnswerKeyScreen}        />
        <Stack.Screen name="StudentExam"      component={StudentExamScreen}      />
      </Stack.Navigator>
    </NavigationContainer>
  );
}