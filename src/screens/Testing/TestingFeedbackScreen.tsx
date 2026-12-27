import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import BackButton from '../../components/BackButton';
import { useAppAlert } from '../../components/AppAlert';
import { useGlobalContext } from '../../context/GlobalContext';
import { submitTestingFeedback } from '../../services/testingManagement';
import { colors } from '../../theme/colors';
import { spacing, borderRadius } from '../../theme/spacing';

export default function TestingFeedbackScreen() {
  const { access } = useGlobalContext();
  const { showAlert } = useAppAlert();
  const active = access?.grants.some(grant => grant.source === 'testing') ?? false;
  const [title,setTitle] = useState('');
  const [description,setDescription] = useState('');
  const [category,setCategory] = useState<'bug'|'playback'|'playlist'|'performance'|'ui'|'other'>('bug');
  const [severity,setSeverity] = useState<'low'|'normal'|'high'|'critical'>('normal');
  const [busy,setBusy] = useState(false);

  async function submit() {
    if (!active || busy || title.trim().length < 3 || description.trim().length < 5) return;
    setBusy(true);
    try {
      await submitTestingFeedback({title:title.trim(),description:description.trim(),category,severity});
      setTitle('');setDescription('');
      showAlert({type:'success',title:'Feedback sent',message:'Thank you. Your report was added to the testing campaign.'});
    } catch(error) {
      showAlert({type:'warning',title:'Could not send feedback',message:error instanceof Error?error.message:'Please try again.'});
    } finally { setBusy(false); }
  }

  return <View style={styles.container}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}><BackButton compact/><Text style={styles.heading}>Testing Feedback</Text></View>
      {!active ? <Text style={styles.muted}>There is no active Testing Management enrollment on this device.</Text> : <>
        <Text style={styles.muted}>Report a problem or share feedback with the VeloTV testing team.</Text>
        <Text style={styles.label}>Category</Text>
        <View style={styles.choices}>{(['bug','playback','playlist','performance','ui','other'] as const).map(value=><Pressable key={value} onPress={()=>setCategory(value)} style={[styles.choice,category===value&&styles.selected]}><Text style={styles.choiceText}>{value}</Text></Pressable>)}</View>
        <Text style={styles.label}>Severity</Text>
        <View style={styles.choices}>{(['low','normal','high','critical'] as const).map(value=><Pressable key={value} onPress={()=>setSeverity(value)} style={[styles.choice,severity===value&&styles.selected]}><Text style={styles.choiceText}>{value}</Text></Pressable>)}</View>
        <TextInput value={title} onChangeText={setTitle} placeholder="Short title" placeholderTextColor={colors.textTertiary} maxLength={160} style={styles.input}/>
        <TextInput value={description} onChangeText={setDescription} placeholder="Describe what happened and how to reproduce it" placeholderTextColor={colors.textTertiary} multiline maxLength={5000} textAlignVertical="top" style={[styles.input,styles.multiline]}/>
        <Pressable accessibilityRole="button" disabled={busy||title.trim().length<3||description.trim().length<5} onPress={submit} style={({pressed})=>[styles.submit,pressed&&styles.pressed,(busy||title.trim().length<3||description.trim().length<5)&&styles.disabled]}>
          {busy?<ActivityIndicator color={colors.white}/>:<Text style={styles.submitText}>Send feedback</Text>}
        </Pressable>
      </>}
    </ScrollView>
  </View>;
}

const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:colors.background},
  content:{padding:spacing.xl,gap:spacing.md},
  header:{flexDirection:'row',alignItems:'center',gap:spacing.md,marginBottom:spacing.md},
  heading:{fontSize:24,fontWeight:'700',color:colors.text},
  muted:{color:colors.textSecondary,fontSize:15,lineHeight:22},
  label:{color:colors.text,fontWeight:'700',marginTop:spacing.sm},
  choices:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},
  choice:{paddingHorizontal:spacing.md,paddingVertical:spacing.sm,borderWidth:1,borderColor:colors.border,borderRadius:borderRadius.md,backgroundColor:colors.backgroundCard},
  selected:{borderColor:colors.primary,backgroundColor:colors.backgroundSecondary},
  choiceText:{color:colors.text,textTransform:'capitalize'},
  input:{minHeight:48,borderWidth:1,borderColor:colors.border,borderRadius:borderRadius.md,padding:spacing.md,color:colors.text,backgroundColor:colors.backgroundCard},
  multiline:{minHeight:150},
  submit:{minHeight:50,alignItems:'center',justifyContent:'center',borderRadius:borderRadius.md,backgroundColor:colors.primary,padding:spacing.md},
  submitText:{color:colors.white,fontWeight:'700'},
  pressed:{opacity:0.85},
  disabled:{opacity:0.5},
});
