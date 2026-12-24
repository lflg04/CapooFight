#include "choosesave.h"
#include "ui_choosesave.h"
#include "gamewidget.h"
#include "initialmenu.h"
#include <QMessageBox>

ChooseSave::ChooseSave(QWidget *parent) :
    QWidget(parent),
    ui(new Ui::ChooseSave)
{
    ui->setupUi(this);
    this->setAttribute(Qt::WA_StyledBackground);
    this->setAttribute(Qt::WA_DeleteOnClose);

    connect(ui->Save1,&QPushButton::clicked,this,&ChooseSave::LoadSave1);
    connect(ui->Save2,&QPushButton::clicked,this,&ChooseSave::LoadSave2);
    connect(ui->Save3,&QPushButton::clicked,this,&ChooseSave::LoadSave3);
    connect(ui->BackToMenu,&QPushButton::clicked,this,[this](){
        InitialMenu* menu = new InitialMenu();
        menu->show();
        this->close();
    });
}

ChooseSave::~ChooseSave()
{
    delete ui;
}
void ChooseSave::LoadSave1(){
    if(!Datas::saveExists(1)){
        QMessageBox::warning(this,"Save Doesn't Exist","Save doesn't exist. Please select a valid save.");
        return;
    }
    Datas * m = new Datas(1);
    m->readConfig();
    GameWidget* gamewidget = new GameWidget(m);
    gamewidget->show();
    this->close();
}
void ChooseSave::LoadSave2(){
    if(!Datas::saveExists(2)){
        QMessageBox::warning(this,"Save Doesn't Exist","Save doesn't exist. Please select a valid save.");
        return;
    }
    Datas * m = new Datas(2);
    m->readConfig();
    GameWidget* gamewidget = new GameWidget(m);
    gamewidget->show();
    this->close();
}
void ChooseSave::LoadSave3(){
    if(!Datas::saveExists(3)){
        QMessageBox::warning(this,"Save Doesn't Exist","Save doesn't exist. Please select a valid save.");
        return;
    }
    Datas * m = new Datas(3);
    m->readConfig();
    GameWidget* gamewidget = new GameWidget(m);
    gamewidget->show();
    this->close();
}
